# wheelmaker.dev

Personal portfolio and contact site for Matt Rademacher / Wheelmaker, LLC.

## Stack

- **Frontend (`public/`):** One static page, hand-written CSS and vanilla JS modules, served directly by Caddy (`encode zstd gzip`). No build step, no libraries, no third-party requests, no trackers, no cookies.
  - A small neural network trains in the visitor's browser on adding months, and the page draws it as a Gothic wheel window: twelve small panes around the middle where a sum goes in, 37 panes that are neurons, and twelve on the rim where the answer comes out. A window's number seeds its training, so `/?window=40000` is the same window in every browser.
  - `js/main.js`: the page itself: the story in words, asking sums, turning the wheel, the contact form
  - `js/flights.js`: getting around. The page has eight places. A door at the foot of the screen, one scroll, one swipe or one key flies the viewer to the next. Windows too small for the words scroll like any other page
  - The copy has two areas that never mix. "The interview" is only questions and punch lines, in giant letters on the floor, plus the film Matt gives it in. Everything else is meant exactly as written and does not refer to the jokes
  - `js/window/network.js`, `worker.js`, `design.js`: the network, its training, and the window drawn from it
  - `js/window/stage.js`, `tour.js`: the canvas, and where the viewer stands at every point of the page
  - `js/window/show.js`, `flight.js`: the glass coming together, asking it sums, and the lesson that takes it apart
  - `js/window/scene.js`, `shaders.js`, `glass.js`, `hall.js`, `gl.js`, `gild.js`: the WebGL 2 drawing, down to the gilded headings
  - What the polished floor mirrors, other than the window and the light of the candles, is looked up in the picture drawn just before (`mirrored` in `shaders.js`), so only what is on the canvas shows up in it. In flight the hall blurs a little, as on film (`swept`), but never the floor the words lie on, and not with motion turned off
  - `js/window/sound.js`, `sound-worker.js`: the sound of the hall. It is on unless the visitor turns it off, which their browser remembers, and starts with their first click, tap or key: no browser allows it sooner
  - `js/window/guest.js`: Matt, who sits at a stone desk in the hall. "Watch the interview", a click on them, or the link `/#interview` walks the viewer up to them, and they talk. `tour.js` has the camera's shots (`SHOTS`), `hall.js` the desk and where it stands (`NAVE`; on tall screens `FOOT`, and `GALLERY` during the interview)
  - `cutout.mp4`, `.webm`: that film without its background: colors on the left half, how solid each point is on the right. `cutout-quiet.*` and `cutout.jpg` show Matt waiting. If the film is ever cut anew, `SHOTS`, `ENDS` and `CUE` (the second the window lights up) go with it
  - `interview.mp4`, `.webm`, `.jpg`: the same interview as an ordinary film, for browsers without the hall and for visitors who have turned motion off. `interview.vtt` has the captions of both
  - `css/flat.css`, `hall.jpg`: the still version, for browsers without WebGL, a graphics card or JavaScript, and for high-contrast themes
  - `hall.jpg` (1600 × 900) and `og.jpg` (1200 × 630, for shared links) are screenshots of the opening
  - Scripts and styles carry a version, `?v=10`, in every import too, so nobody gets a mix of old and new files. When any of them changes, raise them all by one: `grep -rl '?v=' public --include='*.html' --include='*.css' --include='*.js' | xargs perl -pi -e 's/\?v=(\d+)/"?v=".($1+1)/ge'`
- **API (`server/app.py`):** Zero-dependency Python 3.12 HTTP server (`ThreadingHTTPServer`) bound to `127.0.0.1:8095` behind Caddy:
  - `POST /contact` — origin check, honeypot, per-IP rate limiting (5/min, 20/day), Amazon SES SMTP delivery. Answers in JSON, or by sending a form without script back to `/#letter-sent` or `/#letter-unsent`
  - `POST /download-resume` — origin check, rate limiting (10/min), 302 redirect to `/MattRademacher.pdf`
  - `GET /up` — JSON health check

## Local Development

```sh
python3 server/app.py --serve-static --port 8080
```

## Tests

```sh
PYTHONPATH=. python3 -m unittest tests/test_server.py -v   # API
npm install && npx playwright install chromium             # once
npx playwright test                                        # the site in a real browser
```

Node is only needed for the browser tests. They need a computer with a graphics card, because without one the page shows its still version. They reuse a server already running on port 8123, or start one.
