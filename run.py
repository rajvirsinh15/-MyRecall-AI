"""Start the personal workspace. Only the web directory is served."""

import getpass
import sys
import threading
import warnings
import webbrowser
from http.server import ThreadingHTTPServer

from backend import groq
from backend.server import Handler, HOST, PORT


def read_key():
    if not sys.stdin.isatty():
        return ""
    with warnings.catch_warnings():
        warnings.simplefilter("error", getpass.GetPassWarning)
        try:
            key = getpass.getpass(
                "Groq API key (hidden, Enter for local mode): "
            ).strip()
        except (getpass.GetPassWarning, EOFError):
            print("Hidden input unavailable. Starting in local mode.")
            return ""
    if key and (not key.isascii() or not key.isprintable() or " " in key):
        print("Invalid key format. Starting in local mode.")
        return ""
    return key


def main():
    # Bind before requesting a secret so an existing server cannot be mistaken for ours.
    try:
        httpd = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError:
        sys.exit(f"Cannot open {HOST}. Stop the old server and try again.")
    with httpd:
        groq.KEY = read_key()
        address = "http://" + HOST
        print(f"MyRecall at {address}  |  Ctrl+C to stop")
        threading.Timer(0.4, webbrowser.open, args=(address,)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            groq.KEY = ""


if __name__ == "__main__":
    main()
