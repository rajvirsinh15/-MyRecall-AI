from calendar import monthrange
from datetime import datetime, timedelta, date, time, timezone
from zoneinfo import ZoneInfo

def zone(t):
    if t.get("zone"):
        return ZoneInfo(t["zone"])
    return timezone(timedelta(minutes=-t.get("zoneOffset", 0)))

def occurrence(t, day):
    """First scheduled date on or after day. Monthly dates clamp, then recover."""
    start = date.fromisoformat(t["due"])
    repeat = t.get("repeat","once")
    if day <= start:
        return start
    if repeat == "once":
        return None
    if repeat in ("daily","weekly"):
        step = 7 if repeat == "weekly" else 1
        return day + timedelta(days=(start-day).days % step)
    if repeat != "monthly":
        raise ValueError("Unknown repeat")
    anchor = t.get("anchor") or start.day
    def clamp(d):
        return d.replace(day=min(anchor,monthrange(d.year,d.month)[1]))
    current = clamp(day)
    return current if current >= day else clamp(day.replace(day=28)+timedelta(days=4))

def trigger(t, day):
    when = datetime.combine(day, time.fromisoformat(t["clock"]), zone(t))
    return when.astimezone(timezone.utc) - timedelta(minutes=t.get("lead",0))

def next_fire(t, after):
    day = occurrence(t,after.astimezone(zone(t)).date())
    while day:
        fire = trigger(t,day)
        if fire > after:
            return fire
        day = occurrence(t,day+timedelta(days=1))
