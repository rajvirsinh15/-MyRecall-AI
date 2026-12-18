import unittest
import os
from unittest.mock import patch
import deploy


class DeploymentTests(unittest.TestCase):
    def test_domain_input(self):
        self.assertTrue(deploy.domain("recall.example.org"))
        for value in ["https://a.org", "example.org/", "127.0.0.1", "*", "abc.org:8888", "bad.org\nother"]:
            self.assertFalse(deploy.domain(value))

    def test_secrets_excluded(self):
        rules=(deploy.ROOT / ".dockerignore").read_text().splitlines()
        self.assertEqual(rules[0],"**")
        self.assertFalse(any(r.startswith(("!private","!backups")) for r in rules))

    def test_preview_binding(self):
        spec=(deploy.ROOT / "deployment" / "private.yaml").read_text()
        self.assertIn("127.0.0.1:8787:8787",spec)
        self.assertNotIn("ports:",(deploy.ROOT / "compose.hosted.yaml").read_text())

    def test_dump_excludes_sessions(self):
        with patch("deploy.subprocess.run") as call, patch("deploy.subprocess.check_output",return_value=b"TABLE DATA public members\nTABLE DATA public entries"):
            import tempfile
            from pathlib import Path
            with tempfile.TemporaryDirectory() as temp,patch.object(deploy,"BACKUPS",Path(temp)):
                deploy.backup(["docker","compose"],os.environ)
            self.assertIn("--exclude-table-data=sessions",call.call_args.args[0])
            self.assertIn("--exclude-table-data=operator_sessions",call.call_args.args[0])
