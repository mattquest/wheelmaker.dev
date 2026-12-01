# wheelmaker.dev

Personal portfolio and contact site for Matt Rademacher / Wheelmaker, LLC.

## Stack

- **Frontend (`public/`):** Zero-framework static HTML, hand-written CSS, and vanilla JS served directly by Caddy (`encode zstd gzip`). Zero trackers, zero cookies.
- **API (`server/app.py`):** Zero-dependency Python 3.12 HTTP server (`ThreadingHTTPServer`) bound to `127.0.0.1:8095` behind Caddy:
  - `POST /contact` — origin check, honeypot, per-IP rate limiting (5/min), optional reCAPTCHA v3, Amazon SES SMTP delivery
  - `POST /download-resume` — origin check, rate limiting (10/min), optional reCAPTCHA v3, 302 redirect to `/MattRademacher.pdf`
  - `GET /up` — JSON health check

## Local Development

```sh
python3 server/app.py --serve-static --port 8080
```

## Tests

```sh
PYTHONPATH=. python3 -m unittest tests/test_server.py -v
```
