"""Administration never queries workspace entries. Admin credentials live separately."""
import re, secrets, uuid
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field, SecretStr
from sqlalchemy import text
from argon2.exceptions import VerificationError
from . import accounts as a, mail_codes, groq, runtime

router = APIRouter(prefix="/api")
operator_cookie = "__Secure-recall_operator" if runtime.secure else "recall_operator"


def check(encoded, value):
    try:
        a.hasher.verify(encoded or a.dummy, value.get_secret_value())
    except VerificationError:
        raise HTTPException(403, "Incorrect password.")
    if not encoded:
        raise HTTPException(403, "Incorrect password.")


def install_operator(password):
    with a.engine.begin() as db:
        db.execute(text("""INSERT INTO operator_login VALUES (1,:hash)
            ON CONFLICT(id) DO UPDATE SET password_hash=excluded.password_hash"""),
            {"hash": a.hasher.hash(password)})
        db.execute(text("DELETE FROM operator_sessions"))
    a.audit("Admin password set from console")


class Password(BaseModel):
    password: SecretStr = Field(min_length=12, max_length=256)


class CodeRequest(BaseModel):
    email: str = Field(max_length=254)
    purpose: str = Field(pattern="^(registration|reset)$")


@router.post("/code")
def send_code(form: CodeRequest):
    a.limit()
    email = form.email.strip().lower()
    if not mail_codes.enabled or not re.fullmatch(r"[a-z0-9_.+-]+@[a-z0-9.-]+\.[a-z]{2,}", email):
        raise HTTPException(400, "Check email and SMTP configuration.")
    if form.purpose == "registration" and not runtime.invited(email):
        raise HTTPException(403, "Registration is by invitation. Contact the owner.")
    if runtime.managed and form.purpose == "reset":
        with a.engine.connect() as db:
            if not db.scalar(text("SELECT 1 FROM members WHERE email=:e"), {"e":email}):
                return {"ok":True}
    if runtime.public:
        from . import beta
        beta.email_code(email, a.client_address.get())
    mail_codes.send(email, form.purpose)
    return {"ok": True}


@router.post("/reset")
def reset(form: a.Credentials):
    a.limit()
    address = form.email.strip().lower()
    if not form.recovery:
        if not mail_codes.enabled or not address:
            raise HTTPException(400, "Use email verification or a recovery code.")
        mail_codes.verify(address, "reset", form.code)
    with a.engine.begin() as db:
        row = db.execute(text("""SELECT id,recovery FROM members
            WHERE (email=:email AND :email<>'') OR
            (email IS NULL AND :email='' AND username=:username) FOR UPDATE"""),
            dict(email=address, username=form.username.lower())).first()
        if not row or (form.recovery and (not row.recovery or
                not secrets.compare_digest(row.recovery, a.digest(form.code)))):
            raise HTTPException(400, "Invalid or expired code.")
        replace_password(db, row.id, form.password)
    return {"ok": True}


def replace_password(db, owner, password):
    db.execute(text("UPDATE members SET password_hash=:p,recovery=NULL WHERE id=:u"),
               {"p": a.hasher.hash(password.get_secret_value()), "u": owner})
    db.execute(text("DELETE FROM sessions WHERE owner=:u"), {"u": owner})


@router.get("/session")
def session(user=Depends(a.member)):
    return {"owner": str(user.id)}


@router.get("/security")
def profile(request: Request, user=Depends(a.member)):
    with a.engine.connect() as db:
        rows = db.execute(text("SELECT digest,expires FROM sessions WHERE owner=:u AND expires>now() ORDER BY expires"),
                          {"u": user.id})
        active = [{"current": r.digest == a.digest(request.cookies[a.cookie]), "expires": r.expires} for r in rows]
        size = db.scalar(text("SELECT coalesce(sum(pg_column_size(payload)),0) FROM entries WHERE owner=:u"),
                         {"u": user.id})
        email = db.scalar(text("SELECT email FROM members WHERE id=:u"), {"u":user.id})
    return dict(owner=str(user.id), sessions=active, size=size, email=email)


class Control(Password):
    action: str = Field(pattern="^(password|delete|recovery|revoke)$")
    new_password: SecretStr | None = Field(default=None, min_length=12, max_length=256)


@router.post("/security")
def manage(form: Control, request: Request, response: Response, user=Depends(a.member)):
    a.limit()
    with a.engine.begin() as db:
        owner = {"u": user.id}
        check(db.scalar(text("SELECT password_hash FROM members WHERE id=:u FOR UPDATE"), owner), form.password)
        if form.action == "revoke":
            db.execute(text("DELETE FROM sessions WHERE owner=:u AND digest<>:d"),
                       {**owner, "d":a.digest(request.cookies[a.cookie])})
        if form.action == "recovery":
            code = secrets.token_urlsafe(24)
            db.execute(text("UPDATE members SET recovery=:r WHERE id=:u"), {**owner, "r":a.digest(code)})
            return {"code": code}
        if form.action == "password":
            if not form.new_password:
                raise HTTPException(400, "New password required.")
            replace_password(db, user.id, form.new_password)
            response.delete_cookie(a.cookie, secure=runtime.secure, httponly=True, samesite="strict")
        if form.action == "delete":
            db.execute(text("DELETE FROM members WHERE id=:u"), owner)
            response.delete_cookie(a.cookie, secure=runtime.secure, httponly=True, samesite="strict")
    return {"ok": True}


class Message(BaseModel):
    message: str = Field(min_length=1, max_length=1000)


@router.post("/feedback")
def feedback(form: Message, user=Depends(a.member)):
    with a.engine.begin() as db:
        db.execute(text("INSERT INTO feedback(message) VALUES (:m)"), {"m":form.message})
    return {"ok":True}


@router.post("/admin/login")
def operator_login(form: Password, request: Request, response: Response):
    a.limit()
    token = secrets.token_urlsafe(32)
    with a.engine.begin() as db:
        check(db.scalar(text("SELECT password_hash FROM operator_login FOR SHARE")),form.password)
        db.execute(text("DELETE FROM operator_sessions WHERE expires<=now() OR digest=:previous"),
                   {"previous":a.digest(request.cookies.get(operator_cookie,""))})
        db.execute(text("INSERT INTO operator_sessions VALUES (:d,now()+interval '30 minutes')"),
                   {"d":a.digest(token)})
    response.set_cookie(operator_cookie, token, httponly=True, secure=runtime.secure, samesite="strict", path="/api/admin")
    return {"ok":True}


def operator(request: Request):
    key = a.digest(request.cookies.get(operator_cookie,""))
    with a.engine.connect() as db:
        if not db.scalar(text("SELECT 1 FROM operator_sessions WHERE digest=:d AND expires>now()"), {"d":key}):
            raise HTTPException(401, "Sign in as administrator.")
    return key


@router.post("/admin/logout")
def operator_logout(response: Response, key=Depends(operator)):
    with a.engine.begin() as db:
        db.execute(text("DELETE FROM operator_sessions WHERE digest=:d"), {"d":key})
    response.delete_cookie(operator_cookie,path="/api/admin", secure=runtime.secure, httponly=True, samesite="strict")
    return {"ok":True}


@router.get("/admin/status")
def status(key=Depends(operator)):
    with a.engine.connect() as db:
        def rows(sql):
            return [dict(r) for r in db.execute(text(sql)).mappings()]
        users = rows("""SELECT id,username,suspended,
            EXISTS(SELECT 1 FROM sessions WHERE owner=m.id AND expires>now()) AS active
            FROM members m ORDER BY username""")
        events = rows("SELECT at,event FROM activity ORDER BY at DESC LIMIT 30")
        messages = rows("SELECT * FROM feedback ORDER BY resolved, at DESC LIMIT 100")
        count = db.scalar(text("SELECT count(*) FROM activity WHERE event='AI request' AND at>now()-interval '24 hours'"))
        vector = db.scalar(text("SELECT extversion FROM pg_extension WHERE extname='vector'"))
    return dict(users=users, events=events, messages=messages, requests=count, vector=vector,
                groq=bool(groq.KEY), mail=mail_codes.enabled)


class State(BaseModel):
    id: uuid.UUID
    suspended: bool


@router.post("/admin/state")
def set_state(form: State, key=Depends(operator)):
    with a.engine.begin() as db:
        args = {"id": form.id, "state": form.suspended}
        name = db.scalar(text("UPDATE members SET suspended=:state WHERE id=:id RETURNING username"),args)
        if not name:
            raise HTTPException(404,"Unknown member.")
        if form.suspended:
            db.execute(text("DELETE FROM sessions WHERE owner=:id"),args)
    a.audit(("Suspended " if form.suspended else "Reactivated ") + name)
    return {"ok":True}


@router.post("/admin/resolve/{number}")
def resolve(number: int, key=Depends(operator)):
    with a.engine.begin() as db:
        db.execute(text("UPDATE feedback SET resolved=true WHERE id=:n"),{"n":number})
    return {"ok":True}
