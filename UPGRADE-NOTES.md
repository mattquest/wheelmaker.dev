# wheelmaker.dev — Architecture & Deploy Notes

## Current Stack (Dec 1, 2026) — Zero Laravel / Zero PHP
- **Live:** https://wheelmaker.dev/ on Hetzner `consolidated-1` (`46.225.138.74`), `/srv/wheelmaker`.
- **Frontend:** Pure static HTML/CSS/JS in `/srv/wheelmaker/public`, served directly by Caddy with `zstd`/`gzip` compression and custom `/404.html`. Zero session cookies, zero trackers, no build step.
- **Backend (`wheelmaker-api.service`):** Zero-dependency Python 3.12 (`server/app.py`) listening on `127.0.0.1:8095`, proxied by Caddy for `/contact`, `/download-resume`, and `/up`.
  - Reads existing Amazon SES SMTP credentials (`MAIL_*`) and optional `GOOGLE_RECAPTCHA_SECRET` from `/srv/wheelmaker/.env` (`root:www-data`, mode `640`).
  - Handles validation, honeypot trap, same-origin checks, per-IP rate limits, optional reCAPTCHA v3, and Amazon SES SMTP mail delivery.
- **Deploy:**
  ```sh
  cd /srv/wheelmaker && git pull --ff-only && systemctl restart wheelmaker-api
  ```
- **Resume PDF:** `/srv/wheelmaker/public/MattRademacher.pdf` (served via `POST /download-resume` redirect).

## History
- **Nov 11, 2026:** Migrated off AWS Vapor / Laravel 6 to Laravel 13 + PHP-FPM on Hetzner `consolidated-1`.
- **Dec 1, 2026:** Removed Laravel and PHP-FPM entirely; replaced with static Caddy file serving + `server/app.py` systemd unit, removed all Meta references from site copy (keeping résumé PDF intact), and rebuilt the frontend in the Obsidian Atelier design system.
