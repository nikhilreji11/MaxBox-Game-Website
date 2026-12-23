#!/usr/bin/env python3
import argparse
import json
import sqlite3
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DB = BASE_DIR / "maxbox.db"
SCHEMA_FILE = BASE_DIR / "database.sql"


def connect(db_path):
    connection = sqlite3.connect(db_path, timeout=30)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA journal_mode = WAL")
    return connection


def initialize_database(db_path):
    with connect(db_path) as connection:
        connection.executescript(SCHEMA_FILE.read_text(encoding="utf-8"))


def maintenance_loop(db_path, interval_seconds, stop_event):
    while not stop_event.wait(interval_seconds):
        with connect(db_path) as connection:
            # Small routine for keeping the local database tidy and WAL healthy.
            connection.execute("PRAGMA optimize")
            connection.execute(
                "INSERT INTO audit_log(action, details) VALUES (?, ?)",
                ("maintenance", "Background maintenance completed"),
            )


class Handler(BaseHTTPRequestHandler):
    server_version = "MaxboxBackend/1.0"

    def log_message(self, format_string, *args):
        print("%s - %s" % (self.address_string(), format_string % args))

    def send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()

    def read_json(self):
        length = int(self.headers.get("Content-Length", "0"))
        if not length:
            return {}
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            self.send_json(200, {"status": "online"})
            return
        if parsed.path == "/api/leaderboard":
            limit = min(int(parse_qs(parsed.query).get("limit", ["10"])[0]), 100)
            with connect(self.server.db_path) as connection:
                rows = connection.execute(
                    """
                    SELECT p.display_name, MAX(s.score) AS score
                    FROM leaderboard_scores s
                    JOIN pilots p ON p.id = s.pilot_id
                    GROUP BY p.id
                    ORDER BY score DESC
                    LIMIT ?
                    """,
                    (limit,),
                ).fetchall()
            self.send_json(200, {"leaderboard": [dict(row) for row in rows]})
            return
        self.send_json(404, {"error": "Not found"})

    def do_POST(self):
        parsed = urlparse(self.path)
        try:
            data = self.read_json()
            if parsed.path == "/api/pilot":
                name = str(data.get("name", "")).strip()[:20]
                if not name:
                    self.send_json(400, {"error": "Name is required"})
                    return
                with connect(self.server.db_path) as connection:
                    cursor = connection.execute(
                        "INSERT OR IGNORE INTO pilots(display_name) VALUES (?)",
                        (name,),
                    )
                    pilot = connection.execute(
                        "SELECT id, display_name FROM pilots WHERE display_name = ?",
                        (name,),
                    ).fetchone()
                    connection.execute(
                        "INSERT OR IGNORE INTO pilot_profiles(pilot_id) VALUES (?)",
                        (pilot["id"],),
                    )
                    connection.execute(
                        "INSERT OR IGNORE INTO pilot_settings(pilot_id) VALUES (?)",
                        (pilot["id"],),
                    )
                    connection.execute(
                        "INSERT INTO audit_log(pilot_id, action) VALUES (?, ?)",
                        (pilot["id"], "pilot_register_or_login"),
                    )
                self.send_json(201 if cursor.rowcount else 200, dict(pilot))
                return

            if parsed.path == "/api/score":
                pilot_id = int(data["pilot_id"])
                score = max(0, int(data["score"]))
                with connect(self.server.db_path) as connection:
                    pilot = connection.execute(
                        "SELECT id FROM pilots WHERE id = ?", (pilot_id,)
                    ).fetchone()
                    if not pilot:
                        self.send_json(404, {"error": "Pilot not found"})
                        return
                    run = connection.execute(
                        """
                        INSERT INTO game_runs(pilot_id, score)
                        VALUES (?, ?)
                        """,
                        (pilot_id, score),
                    )
                    connection.execute(
                        "INSERT INTO leaderboard_scores(pilot_id, run_id, score) VALUES (?, ?, ?)",
                        (pilot_id, run.lastrowid, score),
                    )
                self.send_json(201, {"pilot_id": pilot_id, "score": score})
                return
            self.send_json(404, {"error": "Not found"})
        except (KeyError, ValueError, json.JSONDecodeError, sqlite3.IntegrityError) as error:
            self.send_json(400, {"error": str(error)})


def main():
    parser = argparse.ArgumentParser(description="MAXBOX local SQLite background service")
    parser.add_argument("--db", default=str(DEFAULT_DB))
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8787)
    parser.add_argument("--maintenance-seconds", type=int, default=300)
    args = parser.parse_args()

    initialize_database(args.db)
    stop_event = threading.Event()
    maintenance = threading.Thread(
        target=maintenance_loop,
        args=(args.db, args.maintenance_seconds, stop_event),
        daemon=True,
        name="maxbox-maintenance",
    )
    maintenance.start()

    server = ThreadingHTTPServer((args.host, args.port), Handler)
    server.db_path = args.db
    print("MAXBOX backend listening on http://%s:%d" % (args.host, args.port))
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        stop_event.set()
        server.server_close()


if __name__ == "__main__":
    main()
