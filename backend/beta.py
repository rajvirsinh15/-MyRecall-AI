"""In-process burst protection for the single-worker HTTPS public beta."""
from collections import defaultdict, deque
import threading
import time
from fastapi import HTTPException
from . import runtime

_windows = defaultdict(deque)
_lock = threading.Lock()
_last = 0

def reserve(rules):
    global _last
    if not runtime.public:
        return
    with _lock:
        now = time.monotonic()
        if now - _last > 60:
            for k, events in list(_windows.items()):
                if not events or now - events[-1] >= k[1]:
                    del _windows[k]
            _last = now
        queues = []
        for label, period, maximum in rules:
            q = _windows[label,period]
            while q and q[0] <= now - period:
                q.popleft()
            if len(q) >= maximum:
                raise HTTPException(429, "Public beta limit reached. Please try again later.")
            queues.append(q)
        for q in queues:
            q.append(now)

def email_code(address,client):
    reserve([("code-total",3600,150),("code-ip:"+client,600,10),("code-to:"+address,900,3)])

def model(owner):
    reserve([("model-global",60,24),("model:"+str(owner),60,6),("model:"+str(owner),3600,60)])
