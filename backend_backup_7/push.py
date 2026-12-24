"""One scheduler in the single-worker account server."""
import base64, json, re, threading, time
from datetime import datetime, timezone, timedelta
from functools import lru_cache
from zoneinfo import ZoneInfo
from fastapi import APIRouter, Depends, Request, HTTPException
from sqlalchemy import text
from pydantic import BaseModel, Field
from py_vapid import Vapid
from pywebpush import webpush, WebPushException
from requests import Session
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from . import accounts, runtime, mail_codes
from .calendar_tasks import occurrence, trigger, zone

router = APIRouter(prefix="/api/push")
providers = re.compile(r"https://(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|(?:[a-z0-9-]+\.)*notify\.windows\.com)/[A-Za-z0-9_./:=?%&+~-]{8,1900}")

@lru_cache(maxsize=1)
def identity():
    with accounts.engine.begin() as db:
        key = Vapid()
        key.generate_keys()
        db.execute(text("INSERT INTO push_identity VALUES(true,:key) ON CONFLICT DO NOTHING"),
                   {"key":key.private_pem().decode()})
        return Vapid.from_pem(db.scalar(text("SELECT material FROM push_identity")).encode())

def session_id(request):
    return accounts.digest(request.cookies[accounts.cookie])

@router.get("/settings")
def settings(request:Request, user=Depends(accounts.member)):
    key = identity().public_key.public_bytes(Encoding.X962,PublicFormat.UncompressedPoint)
    with accounts.engine.connect() as db:
        row = db.execute(text("SELECT morning,preview,endpoint FROM push_devices WHERE session_id=:s"),
                         {"s":session_id(request)}).first()
    return dict(key=base64.urlsafe_b64encode(key).decode().rstrip("="),owner=str(user.id),
                morning=row.morning if row else "",preview=bool(row and row.preview),
                endpoint=row.endpoint if row else "")

class Device(BaseModel):
    endpoint:str = Field(max_length=2048)
    keys:dict[str,str]
    morning:str = Field(pattern=r"^(?:|(?:[01]\d|2[0-3]):[0-5]\d)$")
    zone:str = Field(max_length=80)
    preview:bool=False

@router.post("/enable")
def enable(form:Device, request:Request, user=Depends(accounts.member)):
    accounts.limit()
    try:
        ZoneInfo(form.zone)
        if not providers.fullmatch(form.endpoint):
            raise ValueError()
        for name,n in (("auth",16),("p256dh",65)):
            value = form.keys[name]
            if not re.fullmatch(r"[a-zA-Z0-9_-]{20,90}={0,2}",value) or len(base64.urlsafe_b64decode(value+"==="))!=n:
                raise ValueError()
    except (KeyError,ValueError):
        raise HTTPException(400,"Unsupported push provider, key or time zone.")
    args = dict(s=session_id(request), e=form.endpoint,z=form.zone,m=form.morning,p=form.preview,
                sub=json.dumps(dict(endpoint=form.endpoint,keys={k:form.keys[k] for k in ("auth","p256dh")})))
    with accounts.engine.begin() as db:
        db.execute(text("DELETE FROM push_devices WHERE session_id=:s AND endpoint<>:e"),args)
        db.execute(text("""INSERT INTO push_devices VALUES(:e,:s,CAST(:sub AS jsonb),:z,:m,:p)
            ON CONFLICT(endpoint) DO UPDATE SET session_id=:s,subscription=EXCLUDED.subscription,
            zone=:z,morning=:m,preview=:p"""),args)
    return {"ok":True}

@router.post("/disable")
def disable(request:Request, user=Depends(accounts.member)):
    with accounts.engine.begin() as db:
        db.execute(text("DELETE FROM push_devices WHERE session_id=:s"),{"s":session_id(request)})
    return {"ok":True}

def pending(tasks, device, now):
    local = now.astimezone(ZoneInfo(device.zone))
    today = local.date()
    summary = []
    for t in tasks:
        try:
            if t.get("done") or not t.get("due") or not t.get("clock"):
                continue
            title = " ".join(t["text"].split())[:110]
            if occurrence(t,today)==today:
                summary.append(t["clock"]+" "+title[:48])
            if not t.get("pushAlert"):
                continue
            # Include tomorrow for advance alerts, and yesterday for midnight catch-up.
            day = now.astimezone(zone(t)).date()
            for delta in (-1,0,1):
                target = day + timedelta(days=delta)
                if occurrence(t,target)!=target:
                    continue
                fire = trigger(t,target)
                if timedelta(0)<=now-fire<timedelta(minutes=30):
                    token = t["id"]+"."+str(int(fire.timestamp()*1000))
                    yield token, dict(id=t["id"],title=title if t.get("previewTask") else "MyRecall reminder",
                                      body=f"Due {target} at {t['clock']}",day=str(target),stamp=t["time"])
        except (KeyError,TypeError,ValueError,OverflowError):
            continue
    if device.morning and device.morning<=local.strftime("%H:%M")<"12:00":
        body = " • ".join(sorted(summary)[:4]) if device.preview else ""
        yield "morning."+str(today),dict(title=f"Good morning · {len(summary)} tasks today",
            body=body or ("Open your daily plan" if summary else "Your schedule is clear today."))

class Direct(Session):
    def post(self,*args,**kwargs):
        kwargs["allow_redirects"]=False
        return super().post(*args,**kwargs)

def send(device,token,data):
    args = dict(e=device.endpoint,s=device.session_id,t=token)
    with accounts.engine.begin() as db:
        if not db.scalar(text("""INSERT INTO push_log(endpoint,token)
            SELECT endpoint,:t FROM push_devices WHERE endpoint=:e AND session_id=:s
            ON CONFLICT DO NOTHING RETURNING token"""),args):
            return
    try:
        with Direct() as client:
            result = webpush(subscription_info=device.subscription,
                data=json.dumps(dict(data,tag=token,owner=str(device.owner)),ensure_ascii=False),
                vapid_private_key=identity(),timeout=6,ttl=1800,requests_session=client,
                vapid_claims={"sub":"mailto:"+mail_codes.sender if mail_codes.sender else runtime.origin})
            if not 200<=result.status_code<300:
                raise WebPushException("Push rejected",response=result)
            return True
    except Exception as exc:
        status = getattr(getattr(exc,"response",None),"status_code",None)
        with accounts.engine.begin() as db:
            if status in (404,410):
                db.execute(text("DELETE FROM push_devices WHERE endpoint=:e AND session_id=:s"),args)
            elif status is None or status==429 or status>=500:
                db.execute(text("DELETE FROM push_log WHERE endpoint=:e AND token=:t"),args)
        print("Push delivery failed",status,flush=True)

def tick():
    with accounts.engine.begin() as db:
        db.execute(text("DELETE FROM push_log WHERE created<now()-interval '3 days'"))
        devices=db.execute(text("""SELECT d.*,s.owner FROM push_devices d JOIN sessions s ON s.digest=d.session_id
            JOIN members m ON m.id=s.owner WHERE s.expires>now() AND NOT m.suspended""")).all()
    for device in devices:
        with accounts.engine.connect() as db:
            tasks=db.scalars(text("SELECT payload FROM entries WHERE owner=:u AND payload->>'kind'='Task'"),
                             {"u":device.owner}).all()
        for token,data in pending(tasks,device,datetime.now(timezone.utc)):
            send(device,token,data)

def loop():
    while True:
        try:
            tick()
        except Exception:
            print("Push scheduler unavailable. Retrying.",flush=True)
        time.sleep(10)

def start():
    threading.Thread(target=loop,daemon=True).start()

@router.post("/test")
def trial(request:Request,user=Depends(accounts.member)):
    from uuid import uuid4
    accounts.limit()
    with accounts.engine.connect() as db:
        device=db.execute(text("SELECT d.*,s.owner FROM push_devices d JOIN sessions s ON d.session_id=s.digest WHERE session_id=:s"),
                          {"s":session_id(request)}).first()
    if not device:
        raise HTTPException(400,"Enable this device first.")
    if not send(device,str(uuid4()),dict(title="MyRecall · Test reminder",body="Your device can receive phone alerts.")):
        raise HTTPException(503,"Push provider did not accept this test. Check the server and enable alerts again.")
    return {"ok":True}
