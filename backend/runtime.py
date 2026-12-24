"""An explicit deployment origin is required outside the laptop launcher."""
import os
import re
from urllib.parse import urlsplit
from .server import HOST

managed = os.getenv("MYRECALL_MANAGED") == "1"
origin = os.getenv("MYRECALL_ORIGIN", "") if managed else "http://" + HOST
host = urlsplit(origin).netloc
secure = origin.startswith("https://")
if managed and origin != "http://127.0.0.1:8787":
    if not secure or origin != "https://" + host or not re.fullmatch(
        r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}", host
    ):
        raise RuntimeError("Set the exact HTTPS origin, without path or trailing slash.")


public = managed and secure and os.getenv("MYRECALL_SIGNUP","invite")=="public"

def invited(address):
    if public:
        return bool(address and address.strip())
    if not managed:
        return True
    allowed = {x.strip().lower() for x in os.environ.get("MYRECALL_INVITES","").split(",")}
    return bool(address) and address.strip().lower() in allowed
