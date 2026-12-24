"""Local account mode. All queries use the owner resolved from the session."""

import hashlib, json, secrets, threading, time, uuid
from pathlib import Path
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, Request, Response, HTTPException
from pydantic import BaseModel, Field, SecretStr, FiniteFloat
from sqlalchemy import create_engine, text
from sqlalchemy.exc import IntegrityError
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from alembic.config import Config
from alembic import command
from . import mail_codes, runtime

router = APIRouter(prefix="/api")
class LimitedHasher(PasswordHasher):
    gate = threading.Semaphore(2)
    def hash(self, *args, **kwargs):
        with self.gate:
            return super().hash(*args, **kwargs)
    def verify(self, *args, **kwargs):
        with self.gate:
            return super().verify(*args, **kwargs)

hasher = LimitedHasher()
dummy = hasher.hash(secrets.token_hex(24))
from contextvars import ContextVar
attempts = []
client_address = ContextVar("address", default="localhost")
by_address = {}
lock = threading.Lock()
engine = None
cookie = "__Host-myrecall_session" if runtime.secure else "myrecall_session"


def configure(url):
    global engine
    engine = create_engine(url, pool_pre_ping=True, hide_parameters=True)
    cfg = Config()
    cfg.set_main_option(
        "script_location", str(Path(__file__).resolve().parents[1] / "migrations")
    )
    with engine.begin() as conn:
        cfg.attributes["connection"] = conn
        command.upgrade(cfg, "head")


def digest(key):
    return hashlib.sha256(key.encode()).hexdigest()


class Credentials(BaseModel):
    username: str = Field(default="", pattern=r"^[a-zA-Z0-9_.-]{3,40}$")
    password: SecretStr = Field(min_length=12, max_length=256)


    remember: bool = False
    email: str = Field(default="", max_length=254)
    code: str = Field(default="", max_length=128)
    ticket: str = Field(default="", max_length=128)
    recovery: bool = False


def audit(event):
    with engine.begin() as conn:
        conn.execute(text("INSERT INTO activity(event) VALUES (:e)"), {"e":event})


def limit():
    with lock:
        now = time.monotonic()
        attempts[:] = [t for t in attempts if now - t < 60]
        if runtime.managed:
            addr = client_address.get()
            for ident in list(by_address):
                if now - by_address[ident][-1] >= 60:
                    del by_address[ident]
            recent = [t for t in by_address.get(addr, []) if now - t < 60]
            if len(recent) >= 12 or len(attempts) >= 120:
                raise HTTPException(429, "Wait a minute before trying again.")
            by_address[addr] = recent + [now]
        elif len(attempts) >= 12:
            raise HTTPException(429, "Wait a minute before trying again.")
        attempts.append(now)


class Challenge(BaseModel):
    email: str = Field(max_length=254)
    code: str = Field(pattern=r"^[0-9]{8}$")


# These short-lived grants never enter the URL or browser storage.
grants = {}


@router.post("/verify-registration")
def verify_registration(form: Challenge):
    limit()
    address = form.email.strip().lower()
    if not mail_codes.enabled:
        raise HTTPException(503, "Email verification is unavailable.")
    mail_codes.verify(address, "registration", form.code)
    with engine.connect() as db:
        if db.scalar(text("SELECT 1 FROM members WHERE email=:address"), {"address":address}):
            raise HTTPException(400, "Email already verified. Sign in or reset your password.")
    token = secrets.token_urlsafe(32)
    with lock:
        now = time.monotonic()
        for key, (email, deadline) in list(grants.items()):
            if deadline <= now or email == address:
                del grants[key]
        grants[digest(token)] = (address, now + 600)
    return {"ticket":token}


@router.post("/register")
def register(creds: Credentials):
    limit()
    address = creds.email.strip().lower()
    key = digest(creds.ticket)
    if not creds.username or not runtime.invited(address) or not address or not mail_codes.enabled:
        raise HTTPException(400, "Verify your email and enter a username.")
    with lock:
        grant = grants.pop(key, None)
    if not grant or grant[0] != address or grant[1] <= time.monotonic():
        raise HTTPException(400, "Verification expired. Start again with your email.")
    try:
        with engine.begin() as conn:
            conn.execute(text("""INSERT INTO members(id,username,password_hash,email)
                VALUES (:id,:u,:p,:email)"""),
                dict(id=uuid.uuid4(), u=creds.username.lower(),
                     p=hasher.hash(creds.password.get_secret_value()), email=address))
    except IntegrityError:
        with lock:
            grants[key] = grant
        raise HTTPException(409, "Username or email already taken. Try a different username.")
    return {"created": True}


@router.post("/login")
def login(creds: Credentials, request: Request, response: Response):
    limit()
    hours = 168 if creds.remember else 8
    key = secrets.token_urlsafe(32)
    with engine.begin() as conn:
        row = conn.execute(text("""SELECT id,username,password_hash,suspended FROM members
            WHERE (email=:email AND :email<>'') OR
                  (email IS NULL AND :email='' AND username=:username) FOR UPDATE"""),
            dict(email=creds.email.strip().lower(), username=creds.username.lower())).first()
        try:
            hasher.verify(row.password_hash if row else dummy, creds.password.get_secret_value())
        except VerificationError:
            raise HTTPException(401, "Incorrect sign-in details.")
        if not row or row.suspended:
            raise HTTPException(401, "Incorrect sign-in details.")
        conn.execute(text("DELETE FROM sessions WHERE expires<=now() OR digest=:previous"),
                     {"previous": digest(request.cookies.get(cookie, ""))})
        conn.execute(text("INSERT INTO sessions VALUES (:key,:owner,:end)"),
                     dict(key=digest(key),owner=row.id,
                          end=datetime.now(timezone.utc) + timedelta(hours=hours)))
    response.set_cookie(cookie, key, httponly=True, secure=runtime.secure, samesite="strict",
                        max_age=hours*3600 if creds.remember else None, path="/")
    return {"username": row.username}


def member(request: Request):
    with engine.connect() as conn:
        row = conn.execute(
            text(
                "SELECT m.id,m.username,m.revision FROM members m JOIN sessions s ON s.owner=m.id WHERE s.digest=:d AND s.expires>now() AND NOT m.suspended"
            ),
            dict(d=digest(request.cookies.get(cookie, ""))),
        ).first()
    if not row:
        raise HTTPException(401, "Sign in again.")
    if request.method != "GET" and request.headers.get("x-workspace") != str(row.id):
        raise HTTPException(409, "Account changed. Reload this page.")
    return row


@router.post("/logout")
def logout(request: Request, response: Response, user=Depends(member)):
    with engine.begin() as conn:
        conn.execute(
            text("DELETE FROM sessions WHERE digest=:d"),
            dict(d=digest(request.cookies[cookie])),
        )
    response.delete_cookie(cookie, secure=runtime.secure, httponly=True, samesite="strict")
    return {"ok": True}


@router.get("/workspace")
def workspace(user=Depends(member)):
    with engine.begin() as conn:
        rev = conn.scalar(
            text("SELECT revision FROM members WHERE id=:id FOR SHARE"),
            dict(id=user.id),
        )
        rows = (
            conn.execute(
                text(
                    "SELECT payload FROM entries WHERE owner=:owner ORDER BY (payload->>'time')::bigint DESC"
                ),
                dict(owner=user.id),
            )
            .scalars()
            .all()
        )
    return dict(username=user.username, owner=str(user.id), revision=rev, items=rows)


class Changes(BaseModel):
    revision: int
    remove: list[uuid.UUID] = Field(default_factory=list)
    upsert: list[dict] = Field(default_factory=list)


@router.post("/workspace")
def change(batch: Changes, user=Depends(member)):
    with engine.begin() as conn:
        rev = conn.scalar(
            text(
                "UPDATE members SET revision=revision+1 WHERE id=:id AND revision=:rev RETURNING revision"
            ),
            dict(id=user.id, rev=batch.revision),
        )
        if rev is None:
            raise HTTPException(
                409, "Another window changed your workspace. Reload before continuing."
            )
        for entry_id in batch.remove:
            conn.execute(
                text("DELETE FROM entries WHERE owner=:owner AND id=:id"),
                dict(owner=user.id, id=entry_id),
            )
        for item in batch.upsert:
            try:
                entry_id = uuid.UUID(item["id"])
                if (
                    str(entry_id) != item["id"]
                    or item["kind"]
                    not in ["Chat", "Task", "Note", "Audio", "Image", "Document"]
                    or not isinstance(item["text"], str)
                    or type(item["time"]) != int
                    or not 0 <= item["time"] < 10**15
                ):
                    raise ValueError()
                media = item.get("media", "")
                if media and (
                    not media.startswith(
                        ("data:image/", "data:audio/", "data:application/octet-stream")
                    )
                    or '"' in media
                ):
                    raise ValueError()
            except (KeyError, AttributeError, TypeError, ValueError):
                raise HTTPException(400, "Invalid item.")
            args = dict(
                owner=user.id, id=entry_id, payload=json.dumps(item, ensure_ascii=False)
            )
            conn.execute(
                text("DELETE FROM passages WHERE owner=:owner AND entry_id=:id"), args
            )
            conn.execute(
                text("""INSERT INTO entries VALUES (:owner,:id,CAST(:payload AS jsonb))
             ON CONFLICT(owner,id) DO UPDATE SET payload=EXCLUDED.payload"""),
                args,
            )
            from . import reminders
            reminders.sync(conn,user.id,entry_id,item)
        if runtime.public and batch.upsert:
            usage=conn.execute(text("""SELECT count(*), coalesce(sum(octet_length(payload::text)),0),
                 count(*) FILTER (WHERE payload->>'kind'='Task' AND payload->>'done' IS DISTINCT FROM 'true'
                 AND payload->>'emailAlert'='true') FROM entries WHERE owner=:owner"""),dict(owner=user.id)).one()
            if usage[0]>2000 or usage[1]>32*1024*1024 or usage[2]>12:
                raise HTTPException(413,"Beta account limit: 32 MiB, 2,000 entries or 12 open email reminders. Remove items or disable email alerts.")
    return {"revision": rev}


class Segment(BaseModel):
    id: uuid.UUID
    part: int = Field(ge=0, lt=96)
    vector: list[FiniteFloat] = Field(min_length=384, max_length=384)


class VectorQuery(BaseModel):
    revision: int
    query: list[FiniteFloat] = Field(min_length=384, max_length=384)
    segments: list[Segment] = Field(max_length=96)


@router.post("/rank")
def rank(batch: VectorQuery, user=Depends(member)):
    with engine.begin() as conn:
        rev = conn.scalar(
            text("SELECT revision FROM members WHERE id=:id FOR SHARE"),
            dict(id=user.id),
        )
        if rev != batch.revision:
            raise HTTPException(409, "Reload your workspace.")
        rows = [
            dict(owner=user.id, id=s.id, n=s.part, v=json.dumps(s.vector))
            for s in batch.segments
        ]
        if rows:
            conn.execute(
                text("""INSERT INTO passages(owner,entry_id,segment,embedding)
                SELECT owner,id,:n,CAST(:v AS vector) FROM entries WHERE owner=:owner AND id=:id AND payload->>'kind'<>'Chat'
                ON CONFLICT(owner,entry_id,segment) DO UPDATE SET embedding=EXCLUDED.embedding
                WHERE passages.embedding<>EXCLUDED.embedding"""),
                rows,
            )
        scores = conn.execute(
            text(
                """SELECT entry_id,segment,1-(embedding <=> CAST(:query AS vector)) AS score
            FROM passages WHERE owner=:owner"""
            ),
            dict(query=json.dumps(batch.query), owner=user.id),
        )
        table = {(row.entry_id, row.segment): row.score for row in scores}
        return {"scores": [table.get((s.id, s.part)) for s in batch.segments]}
