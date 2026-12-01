#!/usr/bin/env python3
"""Minimal zero-dependency backend for wheelmaker.dev.

Handles POST /contact (Amazon SES SMTP), POST /download-resume, and GET /up.
Static assets in public/ are served by Caddy in production, or optionally by
this server locally when run with --serve-static.
"""

from __future__ import annotations

import argparse
from collections import defaultdict, deque
from email.message import EmailMessage
from email.parser import BytesParser
from email.policy import default as email_default_policy
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
import os
from pathlib import Path
import re
import signal
import smtplib
import ssl
import sys
import threading
import time
from urllib.parse import parse_qs, urlparse
from urllib.request import Request, urlopen

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MAX_BODY_BYTES = 64 * 1024
ALLOWED_ORIGIN_HOSTS = {
    "wheelmaker.dev",
    "www.wheelmaker.dev",
    "staging.wheelmaker.dev",
    "localhost",
    "127.0.0.1",
}


def load_env_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.is_file():
        return values
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip()
        if len(val) >= 2 and val[0] == val[-1] and val[0] in ("'", '"'):
            val = val[1:-1]
        values[key] = val
    return values


class Config:
    def __init__(self, env: dict[str, str], public_dir: Path | None = None) -> None:
        self.mail_host = env.get("MAIL_HOST", "email-smtp.us-east-1.amazonaws.com")
        self.mail_port = int(env.get("MAIL_PORT", "587") or "587")
        self.mail_username = env.get("MAIL_USERNAME", "")
        self.mail_password = env.get("MAIL_PASSWORD", "")
        self.mail_from_address = env.get("MAIL_FROM_ADDRESS", "noreply@wheelmaker.dev")
        self.mail_from_name = env.get("MAIL_FROM_NAME", "wheelmaker.dev")
        self.mail_to_address = env.get("MAIL_TO_ADDRESS", "matt.t.rademacher@gmail.com")
        self.recaptcha_secret = env.get("GOOGLE_RECAPTCHA_SECRET", "")
        self.public_dir = public_dir


class RateLimiter:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._hits: dict[tuple[str, str], deque[float]] = defaultdict(deque)

    def allow(self, bucket: str, client_ip: str, limit: int, window_seconds: int = 60) -> bool:
        now = time.monotonic()
        cutoff = now - window_seconds
        key = (bucket, client_ip)
        with self._lock:
            q = self._hits[key]
            while q and q[0] <= cutoff:
                q.popleft()
            if len(q) >= limit:
                return False
            q.append(now)
            return True


def verify_recaptcha(secret: str, token: str, remote_ip: str) -> bool:
    if not secret:
        return True
    if not token:
        return False
    payload = f"secret={secret}&response={token}&remoteip={remote_ip}".encode("utf-8")
    req = Request(
        "https://www.google.com/recaptcha/api/siteverify",
        data=payload,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    try:
        with urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        return bool(data.get("success")) and float(data.get("score", 0.0)) >= 0.5
    except Exception as exc:
        print(f"[wheelmaker-api] recaptcha error: {exc}", file=sys.stderr, flush=True)
        return False


def send_contact_email(config: Config, *, name: str, email: str, company: str, message: str) -> None:
    msg = EmailMessage()
    msg["Subject"] = "personal site inquiry"
    msg["From"] = f"{config.mail_from_name} <{config.mail_from_address}>"
    msg["To"] = config.mail_to_address
    msg["Reply-To"] = email

    body = (
        f"from: {name}\n"
        f"email: {email}\n"
        f"company: {company}\n"
        f"message:\n{message}\n"
    )
    msg.set_content(body)

    context = ssl.create_default_context()
    with smtplib.SMTP(config.mail_host, config.mail_port, timeout=15) as smtp:
        smtp.ehlo()
        smtp.starttls(context=context)
        smtp.ehlo()
        if config.mail_username:
            smtp.login(config.mail_username, config.mail_password)
        smtp.send_message(msg)


def parse_request_fields(content_type: str, raw_body: bytes) -> dict[str, str]:
    ctype = (content_type or "").split(";", 1)[0].strip().lower()
    if ctype == "application/json":
        data = json.loads(raw_body.decode("utf-8") or "{}")
        if not isinstance(data, dict):
            return {}
        return {str(k): "" if v is None else str(v) for k, v in data.items()}

    if ctype == "multipart/form-data":
        header_bytes = f"Content-Type: {content_type}\r\nMIME-Version: 1.0\r\n\r\n".encode("utf-8")
        parsed = BytesParser(policy=email_default_policy).parsebytes(header_bytes + raw_body)
        fields: dict[str, str] = {}
        if parsed.is_multipart():
            for part in parsed.iter_parts():
                name = part.get_param("name", header="content-disposition")
                if name:
                    payload = part.get_payload(decode=True) or b""
                    fields[name] = payload.decode("utf-8", errors="replace")
        return fields

    qs = parse_qs(raw_body.decode("utf-8", errors="replace"), keep_blank_values=True)
    return {k: vals[0] if vals else "" for k, vals in qs.items()}


def make_handler(config: Config, limiter: RateLimiter, mailer=send_contact_email, captcha_fn=verify_recaptcha):
    class WheelmakerHandler(BaseHTTPRequestHandler):
        server_version = "wheelmaker"
        sys_version = ""

        def log_message(self, fmt: str, *args) -> None:
            print(f"[wheelmaker-api] {self.client_ip()} - {fmt % args}", file=sys.stderr, flush=True)

        def client_ip(self) -> str:
            xff = self.headers.get("X-Forwarded-For", "")
            if xff:
                return xff.split(",")[0].strip()
            return self.client_address[0]

        def check_origin(self) -> bool:
            origin = self.headers.get("Origin")
            if not origin:
                return True
            host = (urlparse(origin).hostname or "").lower()
            return host in ALLOWED_ORIGIN_HOSTS

        def send_json(self, status: int, payload: dict) -> None:
            body = json.dumps(payload).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def read_body(self) -> bytes | None:
            try:
                length = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                self.send_json(HTTPStatus.BAD_REQUEST, {"status": "error", "message": "Invalid content length."})
                return None
            if length < 0 or length > MAX_BODY_BYTES:
                self.send_json(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"status": "error", "message": "Request too large."})
                return None
            return self.rfile.read(length) if length > 0 else b""

        def do_GET(self) -> None:
            path = urlparse(self.path).path
            if path == "/up":
                self.send_json(HTTPStatus.OK, {"status": "ok"})
                return

            if config.public_dir is not None:
                self._serve_static(path)
                return

            self.send_json(HTTPStatus.NOT_FOUND, {"status": "error", "message": "Not found."})

        def _serve_static(self, path: str) -> None:
            assert config.public_dir is not None
            rel = "index.html" if path in ("", "/") else path.lstrip("/")
            candidate = (config.public_dir / rel).resolve()
            root = config.public_dir.resolve()
            if not str(candidate).startswith(str(root)):
                self._send_file(root / "404.html", HTTPStatus.NOT_FOUND)
                return
            if candidate.is_dir():
                candidate = candidate / "index.html"
            if candidate.is_file():
                self._send_file(candidate, HTTPStatus.OK)
            else:
                self._send_file(root / "404.html", HTTPStatus.NOT_FOUND)

        def _send_file(self, filepath: Path, status: int) -> None:
            if not filepath.is_file():
                self.send_error(HTTPStatus.NOT_FOUND)
                return
            data = filepath.read_bytes()
            ctype, _ = mimetypes.guess_type(str(filepath))
            self.send_response(status)
            self.send_header("Content-Type", ctype or "application/octet-stream")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            self.wfile.write(data)

        def do_POST(self) -> None:
            path = urlparse(self.path).path
            if path == "/contact":
                self._handle_contact()
            elif path == "/download-resume":
                self._handle_download_resume()
            else:
                self.send_json(HTTPStatus.NOT_FOUND, {"status": "error", "message": "Not found."})

        def _handle_contact(self) -> None:
            if not self.check_origin():
                self.send_json(HTTPStatus.FORBIDDEN, {"status": "error", "message": "Invalid request origin."})
                return

            ip = self.client_ip()
            if not limiter.allow("contact", ip, limit=5, window_seconds=60):
                self.send_json(
                    HTTPStatus.TOO_MANY_REQUESTS,
                    {"status": "error", "message": "Too many messages right now. Please try again in a minute."},
                )
                return

            raw = self.read_body()
            if raw is None:
                return

            try:
                fields = parse_request_fields(self.headers.get("Content-Type", ""), raw)
            except Exception:
                self.send_json(HTTPStatus.BAD_REQUEST, {"status": "error", "message": "Malformed request body."})
                return

            # Honeypot: answer with fake success so bots cannot tell it's a trap.
            if fields.get("website", "").strip():
                self.send_json(HTTPStatus.OK, {"status": "ok"})
                return

            name = fields.get("name", "").strip()
            email = fields.get("email", "").strip()
            company = fields.get("company", "").strip()
            message = fields.get("message", "").strip()
            token = fields.get("token", "").strip()

            errors: dict[str, list[str]] = {}
            if not name:
                errors["name"] = ["Please enter your name."]
            elif len(name) > 100:
                errors["name"] = ["Name must be 100 characters or fewer."]

            if not email or not EMAIL_RE.match(email):
                errors["email"] = ["Please enter a valid email address."]
            elif len(email) > 150:
                errors["email"] = ["Email must be 150 characters or fewer."]

            if len(company) > 100:
                errors["company"] = ["Company must be 100 characters or fewer."]

            if not message:
                errors["message"] = ["Please enter a message."]
            elif len(message) > 5000:
                errors["message"] = ["Message must be 5000 characters or fewer."]

            if errors:
                self.send_json(HTTPStatus.UNPROCESSABLE_ENTITY, {"status": "error", "errors": errors})
                return

            if not captcha_fn(config.recaptcha_secret, token, ip):
                self.send_json(
                    HTTPStatus.UNPROCESSABLE_ENTITY,
                    {"status": "error", "message": "The bot check did not pass. Please try again."},
                )
                return

            try:
                mailer(config, name=name, email=email, company=company, message=message)
            except Exception as exc:
                print(f"[wheelmaker-api] mail send failed: {exc}", file=sys.stderr, flush=True)
                self.send_json(
                    HTTPStatus.INTERNAL_SERVER_ERROR,
                    {"status": "error", "message": "Could not send message right now. Please try again shortly."},
                )
                return

            self.send_json(HTTPStatus.OK, {"status": "ok"})

        def _handle_download_resume(self) -> None:
            if not self.check_origin():
                self.send_json(HTTPStatus.FORBIDDEN, {"status": "error", "message": "Invalid request origin."})
                return

            ip = self.client_ip()
            if not limiter.allow("resume", ip, limit=10, window_seconds=60):
                self.send_response(HTTPStatus.FOUND)
                self.send_header("Location", "/?resume_error=rate_limit")
                self.end_headers()
                return

            raw = self.read_body()
            if raw is None:
                return

            try:
                fields = parse_request_fields(self.headers.get("Content-Type", ""), raw)
            except Exception:
                fields = {}

            token = fields.get("token", "").strip()
            if not captcha_fn(config.recaptcha_secret, token, ip):
                self.send_response(HTTPStatus.FOUND)
                self.send_header("Location", "/?resume_error=bot_check")
                self.end_headers()
                return

            self.send_response(HTTPStatus.FOUND)
            self.send_header("Location", "/MattRademacher.pdf")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()

    return WheelmakerHandler


def main() -> None:
    parser = argparse.ArgumentParser(description="wheelmaker.dev API server")
    parser.add_argument("--host", default=os.environ.get("HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8095")))
    parser.add_argument("--env-file", default=os.environ.get("WHEELMAKER_ENV_FILE", ""))
    parser.add_argument("--serve-static", action="store_true", help="Also serve public/ for local development")
    args = parser.parse_args()

    repo_root = Path(__file__).resolve().parent.parent
    env_path = Path(args.env_file) if args.env_file else (repo_root / ".env")
    env = load_env_file(env_path)
    env.update(os.environ)

    public_dir = (repo_root / "public") if args.serve_static else None
    config = Config(env, public_dir=public_dir)
    limiter = RateLimiter()
    handler = make_handler(config, limiter)

    server = ThreadingHTTPServer((args.host, args.port), handler)

    def _shutdown(signum, _frame):
        threading.Thread(target=server.shutdown, daemon=True).start()

    signal.signal(signal.SIGTERM, _shutdown)
    signal.signal(signal.SIGINT, _shutdown)

    print(f"[wheelmaker-api] listening on http://{args.host}:{args.port}", file=sys.stderr, flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
