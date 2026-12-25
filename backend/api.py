"""FastAPI entry point for local PostgreSQL accounts."""

import asyncio, json, urllib.error
from fastapi import FastAPI, Request, Depends
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from fastapi.exceptions import RequestValidationError
from starlette.concurrency import run_in_threadpool
from . import accounts, groq, conversation
from .documents import extract
from .server import ROOT
from . import runtime
from sqlalchemy import text

class BoundWrites:
    """Limit memory-heavy requests separately from static assets and keepalives."""
    def __init__(self, app):
        self.app = app
        self.slots = asyncio.Semaphore(4)

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] in ("GET", "HEAD"):
            return await self.app(scope, receive, send)
        if self.slots.locked():
            busy = JSONResponse({"error":"Server busy. Please try again shortly."}, 503,
                                headers={"Retry-After":"3"})
            return await busy(scope, receive, send)
        async with self.slots:
            await self.app(scope, receive, send)


app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(BoundWrites)
app.include_router(accounts.router)
from . import security, mail_codes
from fastapi.responses import FileResponse
app.include_router(security.router)
from . import reminders
app.include_router(reminders.router)
from . import push
app.include_router(push.router)


@app.get("/login")
@app.get("/admin/login")
def portal():
    return FileResponse(ROOT / "web" / "portal.html")


@app.get("/admin")
def admin_console():
    return FileResponse(ROOT / "web" / "admin.html")


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    return JSONResponse(
        {"error": "Invalid input. Check your username and password length."}, 422
    )


@app.middleware("http")
async def protect(request, call_next):
    if request.method == "GET" and request.url.path == "/livez":
        return JSONResponse({"status":"ok"})
    headers = request.headers
    if headers.get("host") != runtime.host:
        return JSONResponse({"error": "Unexpected host"}, 403)
    if runtime.secure and headers.get("x-forwarded-proto") != "https":
        return JSONResponse({"error":"HTTPS required"},403)
    if request.method not in ("GET", "HEAD"):
        if headers.get("origin") != runtime.origin or headers.get("x-recall") != "1":
            return JSONResponse({"error": "Invalid origin"}, 403)
        size = headers.get("content-length", "")
        if not size.isdigit() or int(size) > 64000000:
            return JSONResponse({"error": "Request exceeds 64 MB."}, 413)
    if runtime.managed:
        accounts.client_address.set(headers.get("x-forwarded-for","").split(",")[-1].strip() or "unknown")
    response = await call_next(request)
    path = request.url.path
    if path in ("/api/login", "/api/admin/login", "/api/register", "/api/reset") and request.method=="POST":
        await run_in_threadpool(accounts.audit, path[5:] + (" succeeded" if response.status_code==200 else " failed"))
    if path in ("/login","/admin","/admin/login"):
        response.headers["Cache-Control"]="no-store"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; connect-src 'self' data:; img-src 'self' blob: data:; media-src 'self' blob: data:; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'"
    )
    if runtime.secure:
        response.headers["Strict-Transport-Security"]="max-age=86400"
    response.headers["Content-Security-Policy"] += "; base-uri 'none'; object-src 'none'; form-action 'self'"
    response.headers["Permissions-Policy"]="camera=(), geolocation=(), microphone=(self)"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    if (
        request.url.path.startswith("/api/")
        or request.url.path == "/config"
        or request.method == "POST"
    ):
        response.headers["Cache-Control"] = "no-store"
    elif request.url.path in ("/", "/index.html", "/sw.js", "/style.css") or request.url.path.startswith("/js/"):
        response.headers["Cache-Control"] = "no-cache"
    return response


@app.get("/healthz")
def health():
    try:
        with accounts.engine.connect() as conn:
            conn.execute(text("SELECT 1 FROM members LIMIT 1"))
        return {"status":"ok"}
    except Exception:
        return JSONResponse({"status":"unavailable"},503)


@app.get("/config")
def config():
    return dict(
        accounts=True, managed=runtime.managed, publicSignup=runtime.public, mail=mail_codes.enabled, connected=bool(groq.KEY), verified_model=groq.selected_model
    )


def events(response):
    with response:
        try:
            for token in conversation.tokens(response):
                yield "data: " + json.dumps(dict(text=token)) + "\n\n"
            yield 'data: {"done":true}\n\n'
        except Exception:
            yield 'data: {"error":"Stream interrupted."}\n\n'


def dispatch(path, data):
    try:
        if path == "/chat":
            return StreamingResponse(
                events(conversation.open_chat(data)), media_type="text/event-stream"
            )
        if path == "/check":
            result = groq.check_chat()
        elif path in ("/pdf", "/docx", "/xlsx", "/pptx"):
            result = extract(data, path[1:])
        elif path in ("/image", "/audio"):
            result = groq.generate(path, data)
        else:
            return {"error": "Unknown operation."}
        if not result.strip() or len(result) > 150000:
            return {"error": "No text or document too long."}
        return {"text": result}
    except urllib.error.HTTPError as e:
        return {"error": groq.explain_http_error(e)}
    except Exception:
        return {"error": "Request failed. Check the file, key or connection."}


@app.post("/{operation}")
async def service(operation: str, request: Request, user=Depends(accounts.member)):
    if runtime.public and operation in ("chat","ask","audio","image","expand","check"):
        from . import beta
        beta.model(user.id)
    data = await request.body()
    if len(data) > 12000000:
        return {"error": "File too large."}
    if operation in ("chat","ask","audio","image","expand","check"):
        await run_in_threadpool(accounts.audit, "AI request")
    return await run_in_threadpool(dispatch, "/" + operation, data)


app.mount("/", StaticFiles(directory=ROOT / "web", html=True), name="web")
