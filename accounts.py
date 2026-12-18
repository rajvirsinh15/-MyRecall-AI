"""Bootstrap an isolated Python environment and loopback PostgreSQL for Windows."""

import os, sys, subprocess, socket, secrets, hashlib, threading, webbrowser, shutil
from pathlib import Path

root = Path(__file__).resolve().parent
os.chdir(root)
if sys.version_info < (3, 11):
    sys.exit("Use Python 3.11 or newer.")
if not shutil.which("docker"):
    sys.exit("Start Docker Desktop, then try again.")
private = root / "private"
private.mkdir(mode=0o700, exist_ok=True)
password = private / "postgres.key"
if not password.exists():
    volumes = subprocess.run(["docker", "volume", "ls", "--format", "{{.Name}}"],
                             capture_output=True, text=True)
    if volumes.returncode:
        sys.exit("Start Docker Desktop and wait until the engine is running.")
    if "myrecall_myrecall-data" in volumes.stdout.splitlines():
        sys.exit("Existing MyRecall database detected. Run the Phase 4 update inside the original folder containing private/postgres.key. Do not delete the volume.")
    with password.open("x") as f:
        f.write(secrets.token_hex(32))
    password.chmod(0o600)
key = password.read_text().strip()


def compose(*args):
    subprocess.run(
        ["docker", "compose", *args],
        env={**os.environ, "RECALL_DB_PASSWORD": key},
        check=True,
    )


if "--stop" in sys.argv:
    compose("stop", "db")
    sys.exit(0)
env = root / ".venv-accounts"
python = env / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
if "--serve" not in sys.argv:
    with socket.socket() as sock:
        try:
            sock.bind(("127.0.0.1", 8765))
        except OSError:
            sys.exit("Stop the old MyRecall server first.")
    compose("up", "-d", "--wait", "db")
    if not python.exists():
        subprocess.run([sys.executable, "-m", "venv", str(env)], check=True)
    marker = env / "dependencies.sha256"
    version = hashlib.sha256(Path("requirements.txt").read_bytes()).hexdigest()
    if not marker.exists() or marker.read_text() != version:
        subprocess.run(
            [str(python), "-m", "pip", "install", "-r", "requirements.txt"], check=True
        )
        marker.write_text(version)
    try:
        sys.exit(subprocess.call([str(python), str(root / "accounts.py"), "--serve", *sys.argv[1:]]))
    except KeyboardInterrupt:
        sys.exit(0)
import uvicorn
from run import read_key
from backend import security, mail_codes
from sqlalchemy import text
import getpass, warnings
warnings.simplefilter("error", getpass.GetPassWarning)
from backend import accounts, groq
from backend.api import app
from sqlalchemy import URL

accounts.configure(
    URL.create(
        "postgresql+psycopg",
        username="myrecall",
        password=key,
        host="127.0.0.1",
        port=55432,
        database="myrecall",
    )
)
with accounts.engine.connect() as db:
    configured = db.scalar(text("SELECT count(*) FROM operator_login"))
if not configured or "--reset-admin" in sys.argv:
    if not sys.stdin.isatty():
        sys.exit("Launch in an interactive terminal to set the admin password.")
    print("Create a separate MyRecall admin password, 12 to 256 characters.")
    while True:
        admin = getpass.getpass("Admin password (hidden): ")
        if 12 <= len(admin) <= 256 and admin == getpass.getpass("Repeat admin password: "):
            security.install_operator(admin)
            del admin
            break
        print("Check password length and matching entries.")
if "--gmail" in sys.argv:
    import re
    mail_codes.server = "smtp.gmail.com"
    mail_codes.sender = input("Gmail sender address: ").strip().lower()
    if not re.fullmatch(r"[a-z0-9_.+-]+@[a-z0-9.-]+[.][a-z]{2,}", mail_codes.sender):
        sys.exit("Check the sender email address.")
if mail_codes.server or mail_codes.sender:
    if not (mail_codes.server and mail_codes.sender):
        sys.exit("Both SMTP host and user are required.")
    mail_codes.password = getpass.getpass("SMTP app password (hidden): ")
    if "--gmail" in sys.argv:
        mail_codes.password = mail_codes.password.replace(" ", "")
    if not mail_codes.password:
        sys.exit("SMTP app password required when email verification is configured.")
    mail_codes.enabled = True
print("User login http://127.0.0.1:8765/login")
print("Admin login http://127.0.0.1:8765/admin/login")
groq.KEY = read_key()
from backend import reminders
reminders.start()
threading.Timer(1, webbrowser.open, args=("http://127.0.0.1:8765/login",)).start()
uvicorn.run(app, host="127.0.0.1", port=8765, access_log=False)
