"""Managed single-worker entry point behind the deployment proxy."""
import getpass
import os
import sys
import warnings

os.environ["MYRECALL_MANAGED"] = "1"
import uvicorn
from sqlalchemy import URL
from backend import accounts, security, mail_codes, groq, reminders
from backend.api import app


def configure():
    accounts.configure(URL.create(
        "postgresql+psycopg", username="recall_app", database="myrecall",
        password=os.environ["RECALL_APP_PASSWORD"], host="db", port=5432,
    ))
    groq.KEY = os.getenv("GROQ_API_KEY","")
    mail_codes.password = os.environ["SMTP_PASSWORD"]
    mail_codes.enabled = bool(mail_codes.password and mail_codes.sender and mail_codes.server)
    if not mail_codes.enabled:
        sys.exit("Configure SMTP for account verification.")


if __name__ == "__main__":
    configure()
    if "--admin" in sys.argv:
        if not sys.stdin.isatty():
            sys.exit("Use an interactive terminal.")
        warnings.simplefilter("error", getpass.GetPassWarning)
        password = getpass.getpass("New admin password (hidden): ")
        if not 12 <= len(password) <= 256 or password != getpass.getpass("Confirm: "):
            sys.exit("Passwords must match and contain 12 to 256 characters.")
        security.install_operator(password)
        print("Admin password updated. Previous admin sessions are invalid.")
    else:
        reminders.start()
        uvicorn.run(app, host="0.0.0.0", port=8000, access_log=False,
                    proxy_headers=False, limit_concurrency=64)
