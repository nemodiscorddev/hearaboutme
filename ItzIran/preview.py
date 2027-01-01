"""Serve HearAboutMe locally with a shared count of distinct browsers."""

import argparse
import json
import os
import re
import sqlite3
from contextlib import closing
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import URLError
from urllib.request import Request, urlopen
from uuid import UUID

ROOT = Path(__file__).resolve().parent.parent
BOOKING_WEBHOOK = re.compile(r"https://discord\.com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+")
DEFAULT_DB = Path(os.getenv("LOCALAPPDATA") or Path.home()) / "HearAboutMe" / "views.sqlite3"


class PreviewHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, database, **kwargs):
        self.database = database
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_POST(self):
        if self.path == "/api/itziran/bookings":
            self.send_booking()
            return
        if self.path != "/api/itziran/views":
            self.send_error(404)
            return
        if self.headers.get_content_type() != "application/json":
            self.send_error(415)
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 128:
                raise ValueError("Invalid body size")
            payload = json.loads(self.rfile.read(length))
            visitor = UUID(payload["visitor"], version=None)
            if visitor.version != 4:
                raise ValueError("Invalid visitor ID")
        except (ValueError, TypeError, KeyError, AttributeError):
            self.send_error(400, "Invalid visitor ID")
            return

        with closing(sqlite3.connect(self.database)) as connection, connection:
            connection.execute("INSERT OR IGNORE INTO itziran_views VALUES (?)", (visitor.hex,))
            count = connection.execute("SELECT COUNT(*) FROM itziran_views").fetchone()[0]

        self.send_json(200, {"count": count})

    def send_booking(self):
        if self.headers.get("Sec-Fetch-Site") == "cross-site":
            self.send_json(403, {"sent": False})
            return
        if self.headers.get_content_type() != "application/json":
            self.send_json(415, {"sent": False})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 8192:
                raise ValueError("Invalid body size")
            payload = json.loads(self.rfile.read(length))
            brief = payload["brief"]
            if not isinstance(brief, str) or not 0 < len(brief.strip()) <= 1800:
                raise ValueError("Invalid booking brief")
        except (ValueError, TypeError, KeyError):
            self.send_json(400, {"sent": False})
            return

        webhook = os.environ.get("ITZIRAN_BOOKING_WEBHOOK_URL", "").strip()
        if not BOOKING_WEBHOOK.fullmatch(webhook):
            self.send_json(503, {"sent": False})
            return

        message = {
            "content": "**HearAboutMe · ItzIran booking request**\n\n" + brief,
            "allowed_mentions": {"parse": []},
        }
        request = Request(
            webhook + "?wait=true",
            data=json.dumps(message).encode(),
            headers={"Content-Type": "application/json", "User-Agent": "HearAboutMeBooking/1.0"},
            method="POST",
        )
        try:
            with urlopen(request, timeout=8) as response:
                delivered = 200 <= response.status < 300
        except (URLError, TimeoutError):
            delivered = False
        self.send_json(200 if delivered else 502, {"sent": delivered})

    def send_json(self, status, data):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--database", type=Path, default=DEFAULT_DB)
    options = parser.parse_args()
    options.database.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(options.database)) as connection, connection:
        connection.execute("CREATE TABLE IF NOT EXISTS itziran_views (visitor TEXT PRIMARY KEY)")

    handler = partial(PreviewHandler, database=options.database)
    with ThreadingHTTPServer(("127.0.0.1", options.port), handler) as server:
        print(f"ItzIran preview: http://127.0.0.1:{server.server_port}/ItzIran/", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
