"""Local account reminders. The application process owns the delivery loop."""
from datetime import datetime, timezone, timedelta
from email.message import EmailMessage
import os
from pathlib import Path
import subprocess
import threading
import time

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from pydantic import Field
from . import accounts, mail_codes, security, runtime

router = APIRouter(prefix="/api/reminders")
windows = os.name == "nt"


def sync(db, owner, entry, item):
    params = {"u": owner, "id": entry}
    wanted = []
    if item.get("kind") == "Task" and not item.get("done"):
        if item.get("emailAlert") is True:
            wanted.append("email")
        if item.get("laptopAlert") is True:
            wanted.append("laptop")
    if wanted:
        try:
            offset = item["zoneOffset"]
            minutes = item["lead"]
            if type(offset) is not int or abs(offset) > 840 or minutes not in (0,5,15,60,1440):
                raise ValueError()
            zone = timezone(timedelta(minutes=-offset))
            due = datetime.strptime(item["due"]+" "+item["clock"], "%Y-%m-%d %H:%M").replace(tzinfo=zone)
            fire = due - timedelta(minutes=minutes)
        except (ValueError, KeyError, TypeError, OverflowError):
            raise HTTPException(400, "Choose a valid date, local time and reminder interval.")
    for channel in ("email","laptop"):
        params["ch"] = channel
        if channel not in wanted:
            db.execute(text("DELETE FROM reminders WHERE owner=:u AND entry_id=:id AND channel=:ch"), params)
            continue
        if channel == "email" and not db.scalar(text("SELECT email FROM members WHERE id=:u"), params):
            raise HTTPException(400, "Link a verified email address first.")
        db.execute(text("""INSERT INTO reminders(owner,entry_id,channel,fire_at,retry_at)
            VALUES (:u,:id,:ch,:fire,:fire) ON CONFLICT(owner,entry_id,channel)
            DO UPDATE SET fire_at=EXCLUDED.fire_at,retry_at=EXCLUDED.retry_at,attempts=0,sent_at=NULL
            WHERE reminders.fire_at<>EXCLUDED.fire_at"""),dict(params,fire=fire))


def laptop():
    if not windows:
        raise HTTPException(400, "Laptop alerts require the Windows launcher.")
    exe = Path(os.environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"
    # Static code only. No user or task content is interpolated into PowerShell.
    script = """
    $ErrorActionPreference = 'Stop'
    Add-Type -AssemblyName System.Windows.Forms
    Add-Type -AssemblyName System.Drawing
    $icon = New-Object System.Windows.Forms.NotifyIcon
    try {
      $icon.Icon = [System.Drawing.SystemIcons]::Information
      $icon.Text = 'MyRecall'
      $icon.Visible = $true
      $icon.ShowBalloonTip(8000,'MyRecall','Task reminder. Open MyRecall to review your tasks.',[System.Windows.Forms.ToolTipIcon]::Info)
      [System.Media.SystemSounds]::Asterisk.Play()
      Start-Sleep -Seconds 9
    } finally { $icon.Dispose() }
    """
    subprocess.run([str(exe),"-NoProfile","-NonInteractive","-STA","-Command",script],
                   creationflags=subprocess.CREATE_NO_WINDOW, check=True, timeout=22,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def email(address, task=None):
    message = EmailMessage()
    message["From"],message["To"] = mail_codes.sender,address
    message["Subject"] = "MyRecall task reminder" if task else "MyRecall test notification"
    if task:
        title = " ".join(task["text"].split())[:120]
        message.set_content(f"{title}\n\nDue {task['due']} at {task['clock']} (scheduled local time).\nOpen MyRecall to review the task.")
    else:
        message.set_content("Your verified address can receive MyRecall task reminders.")
    mail_codes.deliver(message)


class Link(security.Password):
    email: str = Field(max_length=254)
    code: str = Field(default="", max_length=8)


@router.post("/link")
def link(form: Link, user=Depends(accounts.member)):
    import re
    accounts.limit()
    address = form.email.strip().lower()
    if not mail_codes.enabled or not re.fullmatch(r"[a-z0-9_.+-]+@[a-z0-9.-]+\.[a-z]{2,}",address):
        raise HTTPException(400,"Start with --gmail and enter a valid email address.")
    if not runtime.invited(address):
        raise HTTPException(403,"Contact the owner to invite this email.")
    purpose = "link-" + str(user.id)
    with accounts.engine.begin() as db:
        row = db.execute(text("SELECT email,password_hash FROM members WHERE id=:u FOR UPDATE"),{"u":user.id}).one()
        security.check(row.password_hash,form.password)
        if row.email:
            raise HTTPException(400,"An address is already verified.")
        if form.code:
            mail_codes.verify(address,purpose,form.code)
            try:
                db.execute(text("UPDATE members SET email=:e WHERE id=:u"),{"e":address,"u":user.id})
            except IntegrityError:
                raise HTTPException(400,"This address is already registered.")
            return {"linked":True}
    mail_codes.send(address,purpose)
    return {"linked":False}


@router.get("/status")
def status(user=Depends(accounts.member)):
    with accounts.engine.connect() as db:
        address = db.scalar(text("SELECT email FROM members WHERE id=:u"), {"u":user.id})
        rows = db.execute(text("""SELECT channel,fire_at,sent_at,attempts FROM reminders
           WHERE owner=:u ORDER BY abs(extract(epoch FROM (fire_at-now()))) LIMIT 12"""),{"u":user.id})
        return dict(owner=str(user.id),managed=runtime.managed,email=address,mail=mail_codes.enabled,laptop=windows,
                    history=[dict(r) for r in rows.mappings()])


@router.post("/test/{channel}")
def test(channel:str, user=Depends(accounts.member)):
    accounts.limit()
    if channel == "email":
        with accounts.engine.connect() as db:
            address = db.scalar(text("SELECT email FROM members WHERE id=:u"),{"u":user.id})
        if not address or not mail_codes.enabled:
            raise HTTPException(400,"Enable mail and link an address first.")
        email(address)
    elif channel=="laptop":
        try:
            laptop()
        except (OSError,subprocess.SubprocessError):
            raise HTTPException(503,"Windows could not start the alert. Check desktop notification settings.")
    else:
        raise HTTPException(400,"Unknown channel.")
    return {"ok":True}


def dispatch_one(channel):
    with accounts.engine.begin() as db:
        job = db.execute(text("""SELECT r.owner,r.entry_id,r.fire_at,m.email,e.payload
          FROM reminders r JOIN members m ON m.id=r.owner
          JOIN entries e ON e.owner=r.owner AND e.id=r.entry_id
          WHERE NOT m.suspended AND r.sent_at IS NULL AND r.attempts<4
          AND r.channel=:ch AND r.retry_at<=now() AND r.fire_at>now()-interval '24 hours'
          ORDER BY r.retry_at LIMIT 1 FOR UPDATE OF r SKIP LOCKED"""),{"ch":channel}).first()
        if not job:
            return False
        key = dict(u=job.owner,id=job.entry_id,ch=channel,fire=job.fire_at)
        db.execute(text("""UPDATE reminders SET attempts=attempts+1,
            retry_at=now()+interval '2 minutes' WHERE owner=:u AND entry_id=:id AND channel=:ch"""),key)
    try:
        if channel == "email":
            email(job.email,job.payload)
        else:
            laptop()
    except Exception:
        print("Reminder delivery failed. Check notification settings.",flush=True)
        return True
    with accounts.engine.begin() as db:
        db.execute(text("""UPDATE reminders SET sent_at=now() WHERE owner=:u
            AND entry_id=:id AND channel=:ch AND fire_at=:fire"""),key)
    return True


def loop(channel):
    while True:
        try:
            if dispatch_one(channel):
                time.sleep(2)
                continue
        except Exception:
            print("Reminder queue unavailable. Retrying.",flush=True)
        time.sleep(10)


def start():
    for channel, enabled in (("laptop",windows),("email",mail_codes.enabled)):
        if enabled:
            threading.Thread(target=loop,args=(channel,),daemon=True).start()
