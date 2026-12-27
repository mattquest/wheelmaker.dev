# wheelmaker.dev — Architecture & Deploy Notes

## Current Stack (Dec 21, 2026) — Zero Laravel / Zero PHP
- **Live:** https://wheelmaker.dev/ on Hetzner `consolidated-1` (`46.225.138.74`), `/srv/wheelmaker`.
- **Frontend:** Pure static HTML/CSS/JS in `/srv/wheelmaker/public`, served directly by Caddy with `zstd`/`gzip` compression and custom `/404.html`. Zero session cookies, zero trackers, zero third-party requests, no build step.
- **Backend (`wheelmaker-api.service`):** Zero-dependency Python 3.12 (`server/app.py`) listening on `127.0.0.1:8095`, proxied by Caddy for `/contact`, `/download-resume`, and `/up`.
  - Reads existing Amazon SES SMTP credentials (`MAIL_*`) from `/srv/wheelmaker/.env` (`root:www-data`, mode `640`).
  - Handles validation, honeypot trap, same-origin checks, per-IP rate limits, and Amazon SES SMTP mail delivery.
- **Deploy:**
  ```sh
  cd /srv/wheelmaker && git pull --ff-only && systemctl restart wheelmaker-api
  ```
- **Resume PDF:** `/srv/wheelmaker/public/MattRademacher.pdf` (served via `POST /download-resume` redirect).

## History
- **Nov 11, 2026:** Migrated off AWS Vapor / Laravel 6 to Laravel 13 + PHP-FPM on Hetzner `consolidated-1`.
- **Dec 1, 2026:** Removed Laravel and PHP-FPM entirely; replaced with static Caddy file serving + `server/app.py` systemd unit, removed all Meta references from site copy (keeping résumé PDF intact), and rebuilt the frontend in the Obsidian Atelier design system.
- **Dec 22, 2026:** Rebuilt the frontend as a Gothic wheel window (Rademacher is an old German word for wheel maker) grown by a small neural network that trains in the visitor's browser. Removed Three.js, Google Fonts and reCAPTCHA; fonts are self-hosted. The page no longer sends a reCAPTCHA token and the API no longer asks for one, so **restart `wheelmaker-api` when deploying this change**. In its place the API refuses letters without an `Origin` header and takes at most 20 a day from one address. `GOOGLE_RECAPTCHA_SECRET` in the server's `.env` is now unused.
- **Dec 22, 2026:** Replaced the long scroll with flights between eight places, and split the copy into an interview and the facts. Static files only: nothing in this change needs a restart.
- **Dec 22, 2026:** Matt gives the interview in the hall itself, at a stone desk under the wheel, and the viewer walks up to them. Static files only: nothing in this change needs a restart.
- **Dec 23, 2026:** The floor mirrors the desk, the candles and the wall, the desk casts soft shadows, the columns catch the window's light on their edges, and flights blur a little. Static files only: nothing in this change needs a restart.
- **Dec 23, 2026:** New opening and more facts in "The work", the interview as the first door in place of three written jokes, current ventures apart from past ones, and a new résumé PDF. The page no longer carries `noindex`, so search engines may list it. Static files only: nothing in this change needs a restart.
- **Dec 23, 2026:** The page opens silent, and "Watch the interview" turns the sound on. Two quick taps on it, or a tap while the film is still loading, no longer leave Matt sitting there silent. Static files only: nothing in this change needs a restart.
- **Dec 26, 2026:** What the sound switch says holds for the browser session, reloads included, and "Watch the interview" no longer turns the sound of the hall on. Static files only: nothing in this change needs a restart.
- **Dec 26, 2026:** New look: a half wheel of slab glass over black water in place of the Gothic wheel window, stepping stones for the writing, an antique desk and lamp for the interview, and new lettering. Static files only: nothing in this change needs a restart.
