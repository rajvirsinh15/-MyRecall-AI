import unittest
from unittest.mock import patch
from email import policy, message_from_bytes
from backend import runtime, reminders, mail_codes
from backend.email_design import task_email, code_email

class MailTests(unittest.TestCase):
    sender="sender@example.org"
    address="recipient@example.org"
    task=dict(text="દવા લેવી <test> & study",due="2026-12-25",clock="19:05",repeat="daily",zone="Asia/Kolkata")

    def html(self,msg):
        copy=message_from_bytes(msg.as_bytes(),policy=policy.default)
        self.assertFalse(copy.defects)
        self.assertTrue(copy.get_body(('plain',)).get_content())
        return copy.get_body(('html',)).get_content()

    def test_local(self):
        with patch.object(runtime,'secure',False),patch.object(mail_codes,'sender',self.sender),patch.object(mail_codes,'deliver') as send:
            reminders.email(self.address,self.task)
            html=self.html(send.call_args.args[0])
            for token in ("દવા લેવી &lt;test&gt; &amp; study","7:05 PM","Daily","Asia/Kolkata"):
                self.assertIn(token,html)
            self.assertNotIn("href=",html)
            reminders.email(self.address)
            self.assertIn("TEST EMAIL",self.html(send.call_args.args[0]))

    def test_hosted(self):
        with patch.object(runtime,'secure',True), patch.object(runtime,'origin','https://example.org'):
            self.assertIn('https://example.org/#tasks',self.html(task_email(self.sender,self.address,self.task)))

    def test_codes(self):
        for purpose in ('registration','reset','link-owner'):
            msg=code_email(self.sender,self.address,purpose,'00001234')
            html=self.html(msg)
            self.assertIn('00001234',html)
            self.assertIn('10 minutes',html)
            self.assertNotIn('00001234',msg['Subject'])
            self.assertNotIn('owner',html)

    def test_verify(self):
        with patch.object(mail_codes,'sender',self.sender),patch.object(mail_codes,'deliver') as send,patch.object(mail_codes.secrets,'randbelow',return_value=1234):
            mail_codes.send(self.address,"registration")
            self.assertIn('00001234',self.html(send.call_args.args[0]))
            mail_codes.verify(self.address,"registration","00001234")
