"""Render single-process entry point. Only use a dedicated Neon database."""
import os
import uvicorn
from sqlalchemy import make_url, text

os.environ["MYRECALL_MANAGED"] = "1"
os.environ["MYRECALL_ORIGIN"] = os.environ["RENDER_EXTERNAL_URL"].rstrip("/")
from backend import accounts, mail_codes, groq, reminders, runtime
from backend.api import app


def database_url(raw):
    try:
        url = make_url(raw.strip())
        if (url.drivername != "postgresql" or not url.host or
                not url.host.endswith(".neon.tech") or "-pooler." in url.host or
                not url.password or not url.username or not url.database):
            raise ValueError()
        return url.set(drivername="postgresql+psycopg", query={
            "sslmode":"verify-full", "sslrootcert":"/etc/ssl/certs/ca-certificates.crt",
            "channel_binding":"require", "connect_timeout":"15"})
    except Exception:
        raise SystemExit("Check DATABASE_URL. Use the direct Neon PostgreSQL URI.") from None


def configure():
    if not runtime.secure:
        raise SystemExit("HTTPS required.")
    mail_codes.sender = os.environ["MAIL_FROM"].strip()
    mail_codes.api_key = os.environ["BREVO_API_KEY"].strip()
    if "@" not in mail_codes.sender or not mail_codes.api_key:
        raise SystemExit("Set a verified sender and Brevo API key.")
    mail_codes.enabled = True
    groq.KEY = os.getenv("GROQ_API_KEY", "").strip()
    url = database_url(os.environ["DATABASE_URL"])
    try:
        accounts.configure(url)
        with accounts.engine.begin() as conn:
            if not conn.scalar(text("SELECT count(*) FROM operator_login")):
                password = os.getenv("ADMIN_BOOTSTRAP_PASSWORD","")
                if not 20 <= len(password) <= 256:
                    raise SystemExit("Set ADMIN_BOOTSTRAP_PASSWORD for the first launch.")
                conn.execute(text("INSERT INTO operator_login VALUES (1,:hash) ON CONFLICT DO NOTHING"),
                             {"hash":accounts.hasher.hash(password)})
    except Exception as exc:
        raise SystemExit("Database setup failed. Check Neon access and migrations. "+type(exc).__name__) from None


if __name__ == "__main__":
    configure()
    reminders.start()
    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT","10000")),
                access_log=False, proxy_headers=False, limit_concurrency=128, timeout_keep_alive=2)
