"""Manage the isolated MyRecall Docker deployment with Python 3.11+."""
import argparse
from datetime import datetime, timezone
import getpass
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import warnings

ROOT = Path(__file__).resolve().parent
PRIVATE = ROOT / "private"
SETTINGS = PRIVATE / "deployment.json"
BACKUPS = ROOT / "backups"
LOCAL = "http://127.0.0.1:8787"


def domain(value):
    return bool(re.fullmatch(r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}",value))


def configure():
    if SETTINGS.exists():
        sys.exit("Setup already exists. Keep your database passwords. See DEPLOY.md for changes.")
    existing = subprocess.check_output(["docker","volume","ls","--format","{{.Name}}"],text=True)
    if "myrecall6_data" in existing.splitlines():
        sys.exit("Database exists. Recover private/deployment.json before starting.")
    host = input("HTTPS domain only (blank for private Docker preview): ").strip().lower()
    if host and not domain(host):
        sys.exit("Use a domain such as recall.example.org without a URL path.")
    sender = input("Sending email address: ").strip().lower()
    smtp = input("SMTP host [smtp.gmail.com]: ").strip().lower() or "smtp.gmail.com"
    invites = input("Invited email addresses separated by commas [sender]: ").strip().lower()
    allowed = [e.strip() for e in (invites or sender).split(",")]
    if not domain(smtp) or not all(re.fullmatch(r"[a-z0-9_.+-]+@[a-z0-9.-]+\.[a-z]{2,}",e) for e in [sender,*allowed]):
        sys.exit("Check the email address and SMTP host.")
    password = getpass.getpass("SMTP app password (hidden): ")
    if smtp == "smtp.gmail.com":
        password = password.replace(" ","")
    if not password:
        sys.exit("A sending account is required for verified signups.")
    key = getpass.getpass("Groq key (hidden, Enter to skip): ").strip()
    data = dict(MYRECALL_ORIGIN="https://"+host if host else LOCAL,
                MYRECALL_SMTP_USER=sender, MYRECALL_SMTP_HOST=smtp, SMTP_PASSWORD=password,
                MYRECALL_INVITES=",".join(allowed), GROQ_API_KEY=key,
                RECALL_APP_PASSWORD=secrets.token_hex(32),RECALL_POSTGRES_PASSWORD=secrets.token_hex(32))
    PRIVATE.mkdir(mode=0o700, exist_ok=True)
    with SETTINGS.open("x",encoding="utf8") as f:
        json.dump(data,f,indent=2)
    SETTINGS.chmod(0o600)
    print("Stored secrets in private/deployment.json. Back it up securely. No services started.")


def command(local=False):
    if local:
        secret = PRIVATE / "postgres.key"
        if not secret.is_file():
            sys.exit("Run laptop-backup from your original accounts.py folder.")
        env = dict(os.environ, RECALL_DB_PASSWORD=secret.read_text().strip())
        args = ["docker","compose","-p","myrecall","-f","compose.yaml"]
        return args,env
    if not SETTINGS.is_file():
        sys.exit("Run python deploy.py setup first.")
    values = json.loads(SETTINGS.read_text(encoding="utf8"))
    origin = values["MYRECALL_ORIGIN"]
    if origin != LOCAL and not (origin.startswith("https://") and domain(origin[8:])):
        sys.exit("Invalid deployment origin.")
    profile = "private" if origin == LOCAL else "public"
    args = ["docker","compose","-p","myrecall6","-f","compose.hosted.yaml",
            "-f","deployment/"+profile+".yaml"]
    return args,dict(os.environ,**values)


def backup(args,env,local=False):
    BACKUPS.mkdir(mode=0o700,exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    target = BACKUPS / (("laptop-" if local else "server-")+stamp+".dump")
    part = target.with_suffix(".partial")
    prefix = args+["exec","-T","db"]
    user = "myrecall" if local else "postgres"
    try:
        with part.open("xb") as out:
            subprocess.run(prefix+["pg_dump","-U",user,"-Fc","--no-acl","--no-owner","--no-comments",
                "--exclude-table-data=push_log","--exclude-table-data=push_devices","--exclude-table-data=sessions","--exclude-table-data=operator_sessions","myrecall"],
                env=env,stdout=out,check=True)
        with part.open("rb") as src:
            listing = subprocess.check_output(prefix+["pg_restore","--list"],env=env,stdin=src)
        if b"TABLE DATA public members" not in listing or b"TABLE DATA public entries" not in listing:
            sys.exit("Archive did not pass the account table check.")
        part.replace(target)
        print("Checked backup:",target)
    finally:
        part.unlink(missing_ok=True)


def verify_backup(args, env, path):
    """Restore into a new scratch DB. Never replace the active workspace."""
    archive = Path(path).resolve()
    if not archive.is_file() or archive.suffix != ".dump":
        sys.exit("Provide a trusted .dump archive.")
    testdb = "verify_" + secrets.token_hex(8)
    def db(*command, **kwargs):
        subprocess.run(args+["exec","-T","db",*command],env=env,check=True,**kwargs)
    db("createdb","-U","postgres",testdb)
    try:
        db("psql","-U","postgres","-v","ON_ERROR_STOP=1","-d",testdb,"-c",
           "CREATE EXTENSION vector; GRANT USAGE,CREATE ON SCHEMA public TO recall_app;")
        with archive.open("rb") as src:
            db("pg_restore","-U","postgres","--role=recall_app","--exit-on-error",
               "--no-comments","--no-acl","--no-owner","-d",testdb,stdin=src)
        db("psql","-U","postgres","-v","ON_ERROR_STOP=1","-d",testdb,"-c",
           "SET ROLE recall_app; SELECT (SELECT count(*) FROM members) AS accounts, "
           "(SELECT count(*) FROM entries) AS entries, (SELECT count(*) FROM sessions) AS sessions;")
        print("Restore check passed.")
    finally:
        db("dropdb","-U","postgres",testdb)


def main():
    os.chdir(ROOT)
    os.umask(0o077)
    warnings.simplefilter("error",getpass.GetPassWarning)
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action",choices=["setup","up","status","admin","backup","laptop-backup","stop","check","verify-backup"])
    parser.add_argument("archive",nargs="?")
    options=parser.parse_args()
    action=options.action
    if action=="setup":
        return configure()
    local=action=="laptop-backup"
    args,env=command(local)
    def compose(*cmd):
        subprocess.run(args+list(cmd),env=env,check=True)
    if action in ("backup","laptop-backup"):
        return backup(args,env,local)
    if action=="verify-backup":
        if not options.archive:
            sys.exit("Pass a trusted backup filename.")
        return verify_backup(args,env,options.archive)
    if action=="up":
        # The two public bind mounts must be readable inside their containers.
        if os.name == "posix":
            for name in ("init.sh", "Caddyfile"):
                (ROOT / "deployment" / name).chmod(0o644)
        compose("config","--quiet")
        compose("up","-d","--build","--wait","--wait-timeout","240")
        print("Open",env["MYRECALL_ORIGIN"]+"/login")
    elif action=="admin":
        compose("exec","app","python","hosted.py","--admin")
    elif action=="stop":
        compose("stop")
    elif action=="status":
        compose("ps")
    elif action=="check":
        compose("config","--quiet")
        compose("exec","-T","gateway","caddy","validate","--config","/etc/caddy/Caddyfile","--adapter","caddyfile")


if __name__=="__main__":
    try:
        main()
    except FileNotFoundError:
        sys.exit("Check Docker installation and project files.")
    except subprocess.CalledProcessError:
        sys.exit("Docker command failed. Check Docker Desktop or server status and the preceding error.")
