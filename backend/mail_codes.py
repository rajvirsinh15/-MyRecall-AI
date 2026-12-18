"""Optional SMTP over TLS. Short-lived challenges live only in this process."""
import hashlib, os, secrets, smtplib, ssl, threading, time
from email.message import EmailMessage
from fastapi import HTTPException

codes = {}
lock = threading.Lock()
server = os.getenv("MYRECALL_SMTP_HOST", "")
sender = os.getenv("MYRECALL_SMTP_USER", "")
password = ""
enabled = False


def deliver(msg):
    try:
        with smtplib.SMTP_SSL(server, 465, context=ssl.create_default_context(), timeout=12) as client:
            client.login(sender, password)
            client.send_message(msg)
    except Exception:
        raise HTTPException(503, "Email unavailable. Check SMTP settings.")


def send(address, purpose):
    key = (address, purpose)
    now = time.monotonic()
    code = f"{secrets.randbelow(100000000):08d}"
    with lock:
        for k in list(codes):
            if codes[k][0] <= now:
                del codes[k]
        if key in codes and codes[key][0] > now + 540:
            return
        codes[key] = [now + 600, hashlib.sha256(code.encode()).digest(), 5]
    msg = EmailMessage()
    msg["From"], msg["To"] = sender, address
    msg["Subject"] = "MyRecall " + purpose.split("-")[0] + " code"
    msg.set_content(f"Your code is {code}. It expires in 10 minutes. If you did not request it, ignore this email.")
    try:
        deliver(msg)
    except HTTPException:
        with lock:
            codes.pop(key, None)
        raise HTTPException(503, "Email unavailable. Check SMTP settings.")


def verify(address, purpose, value):
    with lock:
        key = (address, purpose)
        entry = codes.get(key)
        if entry and entry[0] > time.monotonic() and entry[2] > 0:
            entry[2] -= 1
            if secrets.compare_digest(entry[1], hashlib.sha256(value.encode()).digest()):
                del codes[key]
                return
    raise HTTPException(400, "Invalid or expired code.")
