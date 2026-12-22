"""Tests for wheelmaker.dev zero-dependency backend."""

from __future__ import annotations

from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import threading
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

from server.app import Config, RateLimiter, make_handler, send_contact_email

LETTER = {"name": "Alex", "email": "alex@example.com", "company": "Acme", "message": "Hello there"}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class ServerTest(unittest.TestCase):
    def setUp(self) -> None:
        self.opener = build_opener(ProxyHandler({}))
        self.no_redirect_opener = build_opener(ProxyHandler({}), NoRedirect)
        self.sent_emails: list[dict] = []

        def fake_mailer(config, **kwargs):
            self.sent_emails.append(kwargs)

        repo_root = Path(__file__).resolve().parent.parent
        config = Config({}, public_dir=repo_root / "public")
        handler = make_handler(config, RateLimiter(), mailer=fake_mailer)
        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        self.port = self.httpd.server_address[1]
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self) -> None:
        self.httpd.shutdown()
        self.httpd.server_close()

    def url(self, path: str) -> str:
        return f"http://127.0.0.1:{self.port}{path}"

    def post(self, fields: dict, headers: dict | None = None) -> tuple[int, dict]:
        """Sends a letter the way the page's script does."""
        usual = {"Content-Type": "application/json", "Accept": "application/json", "Origin": "https://wheelmaker.dev"}
        req = Request(self.url("/contact"), data=json.dumps(fields).encode("utf-8"), headers=usual | (headers or {}), method="POST")
        try:
            with self.opener.open(req) as resp:
                return resp.status, json.loads(resp.read())
        except HTTPError as error:
            return error.code, json.loads(error.read())

    def test_health_check(self) -> None:
        with self.opener.open(self.url("/up")) as resp:
            self.assertEqual(resp.status, 200)
            self.assertEqual(json.loads(resp.read()), {"status": "ok"})

    def test_contact_success(self) -> None:
        self.assertEqual(self.post(LETTER), (200, {"status": "ok"}))
        self.assertEqual(self.sent_emails, [LETTER])

    def test_contact_honeypot_skips_mail(self) -> None:
        self.assertEqual(self.post(LETTER | {"website": "https://spam.example"}), (200, {"status": "ok"}))
        self.assertEqual(self.sent_emails, [])

    def test_contact_validation_422(self) -> None:
        status, body = self.post({"name": "", "email": "not-an-email", "message": ""})
        self.assertEqual(status, 422)
        self.assertEqual(set(body["errors"]), {"name", "email", "message"})

    def test_contact_only_from_its_own_page(self) -> None:
        for origin in ("https://elsewhere.example", ""):
            self.assertEqual(self.post(LETTER, {"Origin": origin})[0], 403)
        self.assertEqual(self.sent_emails, [])

    def test_contact_limits_each_visitor(self) -> None:
        with patch("server.app.time") as clock:
            def post(ip: str, second: int) -> int:
                clock.monotonic.return_value = second
                return self.post(LETTER, {"X-Forwarded-For": ip})[0]

            self.assertEqual([post("203.0.113.1", 0) for _ in range(6)], [200] * 5 + [429])                 # five a minute
            self.assertEqual(post("203.0.113.2", 0), 200)
            self.assertEqual([post("203.0.113.3", 60 * i) for i in range(21)], [200] * 20 + [429])          # twenty a day
            self.assertEqual(post("203.0.113.3", 86_400), 200)

    def test_contact_without_script_goes_back_to_the_page(self) -> None:
        def send(fields: dict) -> tuple[int, str]:
            headers = {"Origin": "https://wheelmaker.dev", "Accept": "text/html,*/*;q=0.8"}
            with self.assertRaises(HTTPError) as ctx:
                self.no_redirect_opener.open(Request(self.url("/contact"), data=urlencode(fields).encode("utf-8"), headers=headers, method="POST"))
            return ctx.exception.code, ctx.exception.headers["Location"]

        self.assertEqual(send(LETTER), (303, "/#letter-sent"))
        self.assertEqual(send(LETTER | {"message": ""}), (303, "/#letter-unsent"))
        self.assertEqual(self.sent_emails, [LETTER])

    def test_letter_arrives_whole_and_replies_go_to_its_writer(self) -> None:
        with patch("server.app.smtplib.SMTP") as smtp:
            send_contact_email(Config({"MAIL_TO_ADDRESS": "inbox@example.com"}), **LETTER | {"name": "Zoë", "message": "Hello,\nMatt"})
        (mail,), _ = smtp.return_value.__enter__.return_value.send_message.call_args
        self.assertEqual((mail["To"], mail["Reply-To"]), ("inbox@example.com", "alex@example.com"))
        for part in ("Zoë", "Acme", "Hello,\nMatt"):
            self.assertIn(part, mail.get_content())

    def test_download_resume_redirects_to_pdf(self) -> None:
        with self.assertRaises(HTTPError) as ctx:
            self.no_redirect_opener.open(Request(self.url("/download-resume"), data=b"", method="POST"))
        self.assertEqual(ctx.exception.code, 302)
        with self.opener.open(self.url(ctx.exception.headers["Location"])) as resp:
            self.assertEqual(resp.headers["Content-Type"], "application/pdf")

    def test_film_is_served_in_pieces(self) -> None:
        whole = (Path(__file__).resolve().parent.parent / "public/interview.mp4").read_bytes()
        for asked, piece in (("bytes=0-1", whole[:2]), ("bytes=1000-", whole[1000:])):
            with self.opener.open(Request(self.url("/interview.mp4"), headers={"Range": asked})) as resp:
                self.assertEqual((resp.status, resp.headers["Content-Type"]), (206, "video/mp4"))
                self.assertTrue(resp.headers["Content-Range"].endswith(f"/{len(whole)}"))
                self.assertEqual(resp.read(), piece)


if __name__ == "__main__":
    unittest.main()
