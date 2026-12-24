"""Run with python -m unittest discover -s tests. Never uses a real API key."""

import io
import json
import threading
import unittest
import urllib.request
from http.server import ThreadingHTTPServer
from unittest.mock import patch
from urllib.error import HTTPError

from backend import server, groq


class GatewayTests(unittest.TestCase):
    def setUp(self):
        self.http = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        threading.Thread(target=self.http.serve_forever, daemon=True).start()
        self.addCleanup(self.http.server_close)
        self.addCleanup(self.http.shutdown)
        self.url = f"http://127.0.0.1:{self.http.server_port}"
        self.origin = "http://" + server.HOST

    def call(self, path, body=None, origin=None):
        request = urllib.request.Request(
            self.url + path,
            body,
            headers={
                "Host": server.HOST,
                "Origin": origin or self.origin,
                "X-Recall": "1",
            },
        )
        with urllib.request.urlopen(request) as result:
            return json.load(result)

    def test_wrong_origin(self):
        with self.assertRaises(HTTPError) as error:
            self.call("/check", b"test", "https://example.com")
        self.assertEqual(error.exception.code, 403)

    def test_private_code_is_outside_web_root(self):
        with self.assertRaises(HTTPError) as error:
            self.call("/backend/groq.py")
        self.assertEqual(error.exception.code, 404)

    @patch.object(groq, "KEY", "dummy-private-value")
    def test_config_exposes_no_key(self):
        self.assertEqual(
            self.call("/config"), {"connected": True, "verified_model": None}
        )

    @patch.object(groq, "selected_model", None)
    @patch.object(groq, "groq")
    def test_unsupported_model_is_skipped(self, api):
        first, second = groq.CHAT_MODELS[:2]
        api.side_effect = [
            {"data": [{"id": first}, {"id": second}, {"id": "whisper-large-v3"}]},
            HTTPError("url", 404, "", {}, io.BytesIO(b"model_not_found")),
            {"choices": [{"message": {"content": "OK"}}]},
            {"choices": [{"message": {"content": "answer"}}]},
        ]
        with patch.dict("os.environ", {"GROQ_MODEL": first}):
            self.assertEqual(self.call("/check", b"test")["text"], second)
        self.assertEqual(self.call("/ask", b"test")["text"], "answer")
        self.assertEqual(json.loads(api.call_args.args[1])["model"], second)

    @patch.object(groq, "KEY", "")
    def test_local_start(self):
        self.assertFalse(self.call("/config")["connected"])
        self.assertIn("error", self.call("/check", b"test"))

    def test_errors_do_not_repeat_provider_body(self):
        error = HTTPError(
            "url", 401, "", {}, io.BytesIO(b"invalid: dummy-private-value")
        )
        self.assertNotIn("dummy-private-value", groq.explain_http_error(error))
