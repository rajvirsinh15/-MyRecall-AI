import json
import unittest
from backend.conversation import build_messages, tokens


class ConversationTests(unittest.TestCase):
    def test_short_history_and_numbered_evidence(self):
        packet = dict(
            question="Where?",
            excerpts=["Saved note"],
            history=[{"q": str(i), "a": "reply"} for i in range(6)],
        )
        messages = build_messages(json.dumps(packet).encode())
        self.assertEqual(len(messages), 10)
        self.assertEqual(messages[1]["content"], "2")
        self.assertEqual(
            json.loads(messages[-1]["content"])["excerpts"],
            [{"id": 1, "text": "Saved note"}],
        )

    def test_stream_uses_only_public_content(self):
        frames = [
            b'data: {"choices":[{"delta":{"reasoning":"internal"}}]}\n',
            b'data: {"choices":[{"delta":{"content":"hello"}}]}\n',
            b'data: {"choices":[{"delta":{"content":" world"}}]}\n',
            b"data: [DONE]\n",
        ]
        self.assertEqual("".join(tokens(frames)), "hello world")

    def test_truncated_response(self):
        with self.assertRaises(ValueError):
            list(tokens([b"\n"]))

    def test_invalid_question(self):
        with self.assertRaises(ValueError):
            build_messages(b'{"question":" "}')
