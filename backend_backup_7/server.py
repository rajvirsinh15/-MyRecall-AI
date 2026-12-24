"""Loopback-only HTTP interface."""

from http.server import SimpleHTTPRequestHandler
import json
from pathlib import Path
import urllib.error

from . import groq, conversation
from .documents import extract

ROOT = Path(__file__).resolve().parents[1]
PORT = 8765
HOST = f"127.0.0.1:{PORT}"


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {
        ".js": "text/javascript",
        ".wasm": "application/wasm",
        ".css": "text/css",
        ".webmanifest": "application/manifest+json",
        ".png": "image/png",
        ".html": "text/html",
    }

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT / "web"), **kw)

    def list_directory(self, path):
        self.send_error(404)

    def log_request(self, code="-", size="-"):
        pass

    def end_headers(self):
        if self.path.split("?")[0] in ("/","/index.html","/sw.js") or self.path.startswith(("/js/","/style.css")):
            self.send_header("Cache-Control", "no-cache")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header(
            "Permissions-Policy", "camera=(), geolocation=(), microphone=(self)"
        )

        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; connect-src 'self' data:; img-src 'self' blob: data:; media-src 'self' blob: data:; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
        )
        super().end_headers()

    def reply(self, **obj):
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(json.dumps(obj).encode())

    def do_GET(self):
        if self.headers.get("Host") != HOST:
            return self.send_error(403)
        if self.path == "/config":
            return self.reply(
                connected=bool(groq.KEY), verified_model=groq.selected_model
            )
        super().do_GET()

    def do_POST(self):
        if (
            self.headers.get("Host") != HOST
            or self.headers.get("Origin") != "http://" + HOST
            or self.headers.get("X-Recall") != "1"
        ):
            return self.send_error(403)
        try:
            size = int(self.headers["Content-Length"])
            if not 0 < size <= 12000000:
                raise ValueError("File too large or empty.")
            data = self.rfile.read(size)
            if self.path in ("/pdf", "/docx", "/pptx", "/xlsx"):
                result = extract(data, self.path[1:])
            elif self.path == "/chat":
                return conversation.stream(self, data)
            elif self.path == "/check":
                result = groq.check_chat()
            elif self.path in ("/expand", "/ask", "/audio", "/image"):
                result = groq.generate(self.path, data)
            else:
                return self.send_error(404)
            if not result.strip():
                raise ValueError("No readable text found. Add a description manually.")
            if len(result) > 150000:
                raise ValueError("Use a shorter file (150,000 characters max).")
            self.reply(text=result)
        except urllib.error.HTTPError as e:
            self.reply(error=groq.explain_http_error(e))
        except (urllib.error.URLError, TimeoutError):
            self.reply(
                error="Cannot reach Groq. Check your connection and TLS settings."
            )
        except UnicodeError:
            self.reply(error="Invalid text encoding.")
        except ValueError as e:
            self.reply(error=str(e))
        except Exception:
            self.reply(
                error="Could not process this request. Check the file or connection."
            )
