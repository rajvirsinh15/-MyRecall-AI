import unittest
from types import SimpleNamespace
from datetime import date, datetime, timezone
from backend.calendar_tasks import occurrence,next_fire
from backend.push import pending,providers

class DailyTests(unittest.TestCase):
    def setUp(self):
        self.task=dict(text="Call Mom",repeat="daily",lead=0,due="2026-12-20",clock="08:00",id="a",time=1,zone="Asia/Kolkata",pushAlert=True)
        self.device=SimpleNamespace(zone="Asia/Kolkata",morning="08:00",preview=False)
        self.now=datetime(2026,12,24,2,30,tzinfo=timezone.utc)

    def test_day(self):
        rows=list(pending([self.task],self.device,self.now))
        self.assertEqual(len(rows),2)
        self.assertNotIn("Call Mom",str(rows))
        self.task["previewTask"]=True
        self.device.preview=True
        self.assertEqual(str(list(pending([self.task],self.device,self.now))).count("Call Mom"),2)

    def test_completed(self):
        self.task["done"]=True
        rows=list(pending([self.task],self.device,self.now))
        self.assertEqual(len(rows),1)
        self.assertIn("0 tasks",rows[0][1]["title"])

    def test_monthly(self):
        self.task.update(due="2027-01-31",repeat="monthly")
        self.assertEqual(occurrence(self.task,date(2027,2,1)),date(2027,2,28))
        self.assertEqual(occurrence(self.task,date(2027,3,1)),date(2027,3,31))

    def test_dst(self):
        self.task.update(zone="America/New_York",due="2027-03-13")
        self.assertEqual(next_fire(self.task,datetime(2027,3,13,14,tzinfo=timezone.utc)).hour,12)

    def test_providers(self):
        self.assertIsNone(providers.fullmatch("https://example.org/token/123456789"))
        self.assertTrue(providers.fullmatch("https://web.push.apple.com/123456789"))
