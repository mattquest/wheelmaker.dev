"""Tests for wheelmaker.dev zero-dependency backend."""

from __future__ import annotations

from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import threading
import unittest
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

from server.app import Config, RateLimiter, make_handler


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
        handler = make_handler(config, RateLimiter(), mailer=fake_mailer, captcha_fn=lambda *_: True)
        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        self.port = self.httpd.server_address[1]
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self) -> None:
        self.httpd.shutdown()
        self.httpd.server_close()

    def url(self, path: str) -> str:
        return f"http://127.0.0.1:{self.port}{path}"

    def test_health_check(self) -> None:
        with self.opener.open(self.url("/up")) as resp:
            self.assertEqual(resp.status, 200)
            self.assertEqual(json.loads(resp.read()), {"status": "ok"})

    def test_contact_success(self) -> None:
        payload = json.dumps({
            "name": "Alex",
            "email": "alex@example.com",
            "company": "Acme",
            "message": "Hello there",
        }).encode("utf-8")
        req = Request(self.url("/contact"), data=payload, headers={"Content-Type": "application/json"}, method="POST")
        with self.opener.open(req) as resp:
            self.assertEqual(resp.status, 200)
            self.assertEqual(json.loads(resp.read()), {"status": "ok"})
        self.assertEqual(len(self.sent_emails), 1)
        self.assertEqual(self.sent_emails[0]["email"], "alex@example.com")

    def test_contact_honeypot_skips_mail(self) -> None:
        payload = json.dumps({
            "name": "Bot",
            "email": "bot@example.com",
            "website": "https://spam.example",
            "message": "Buy now",
        }).encode("utf-8")
        req = Request(self.url("/contact"), data=payload, headers={"Content-Type": "application/json"}, method="POST")
        with self.opener.open(req) as resp:
            self.assertEqual(resp.status, 200)
            self.assertEqual(json.loads(resp.read()), {"status": "ok"})
        self.assertEqual(len(self.sent_emails), 0)

    def test_contact_validation_422(self) -> None:
        payload = json.dumps({"name": "", "email": "not-an-email", "message": ""}).encode("utf-8")
        req = Request(self.url("/contact"), data=payload, headers={"Content-Type": "application/json"}, method="POST")
        with self.assertRaises(HTTPError) as ctx:
            self.opener.open(req)
        self.assertEqual(ctx.exception.code, 422)
        body = json.loads(ctx.exception.read())
        self.assertIn("name", body["errors"])
        self.assertIn("email", body["errors"])
        self.assertIn("message", body["errors"])

    def test_download_resume_redirects_to_pdf(self) -> None:
        req = Request(
            self.url("/download-resume"),
            data=urlencode({"token": ""}).encode("utf-8"),
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            method="POST",
        )
        with self.assertRaises(HTTPError) as ctx:
            self.no_redirect_opener.open(req)
        self.assertEqual(ctx.exception.code, 302)
        self.assertEqual(ctx.exception.headers["Location"], "/MattRademacher.pdf")


if __name__ == "__main__":
    unittest.main()
