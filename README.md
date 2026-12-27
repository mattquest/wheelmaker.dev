# wheelmaker.dev

Personal portfolio and contact site for Matt Rademacher / Wheelmaker, LLC.

## Stack

- **Frontend (`public/`):** One static page, hand-written CSS and vanilla JS modules, served directly by Caddy (`encode zstd gzip`). No build step, no libraries, no third-party requests, no trackers, no cookies.
  - A small neural network trains in the visitor's browser on adding months, and the page draws it as a wheel of slab glass that stands halfway in black water: twelve panes around the hub where a sum goes in, 37 that are neurons, the hub among them, and twelve at the rim where the answer comes out. Every pane is pieced together from small slabs. The wheel turns like a mill wheel until the answer stands at the top. A window's number seeds its training, so `/?window=40000` is the same window in every browser.
  - `js/main.js`: the page itself: the story in words, asking sums, turning the wheel, the contact form. The words of the opening wait until the window is finished, or until the visitor does anything (`greet`)
  - `js/flights.js`: getting around. The page has five places. A door at the foot of the screen, one scroll, one swipe or one key flies the viewer to the next, and a link in the corner leads back to the start. Windows too small for the words scroll like any other page
  - The jokes are all in the interview, a film. Everything written on the page is meant exactly as it stands and does not refer to them
  - `js/window/network.js`, `worker.js`, `design.js`: the network, its training, and the window drawn from it
  - `js/window/stage.js`, `tour.js`: the canvas, and where the viewer stands at every point of the page
  - `js/window/show.js`, `flight.js`: the glass coming together, asking it sums, and the lesson that takes it apart
  - `js/window/scene.js`, `shaders.js`, `glass.js`, `hall.js`, `gl.js`: the WebGL 2 drawing. One hall serves all screens; only the camera stands elsewhere on a tall one
  - The floor is water. What it mirrors is drawn a second time, upside down and at half the size (`mirror` in `scene.js`). In flight the hall blurs a little, as on film (`swept` in `shaders.js`), and the words on the stones a little more, or they would flicker (`uSmear`), but not with motion turned off
  - `js/window/stones.js`: the stepping stones under everything written about the work. Each is cut to the size of its words as the browser has laid them out (`.stone` in `site.css`), so a longer text gets a bigger stone by itself
  - `js/window/carving.js`: everything that is cut into stone. The name in the wall over the window is cut as a letter cutter does it, with strokes shaped like a V, after Roman inscriptions. `.hero h1` in `site.css` says where it stands and how large, and the stone follows. The words on the stepping stones are cut in right where the page has them, so they stay on them in flight; when the viewer has come to rest the page's own words lie over them, sharp and selectable
  - `js/window/waves.js`: the waves on the water. Each runs as fast as a real one of its length and dies down within half a minute. Then the water is a dark mirror, in which only the long, slow ones never quite stop
  - `js/window/desk.js`: the desk and the lamp, modeled after a partners' desk by A. W. N. Pugin, made by Gillows about 1855 in the pattern of the Palace of Westminster, and a Tiffany Studios table lamp of about 1915
  - `js/window/sound.js`, `sound-worker.js`: the sound of the hall. The page opens silent. "Sound" in the menu turns it on or off, and that holds until the browser session ends (`sessionStorage`), reloads included. The interview is always heard, with the hall quiet, and leaves the switch as it was
  - `js/window/guest.js`: Matt, who sits at the desk before the hub of the wheel. "Watch the interview", a click on them, or the link `/#interview` takes the viewer over the water to them, and they talk. `tour.js` has the camera's shots (`SHOTS`), `hall.js` where they sit (`HALL.seat`)
  - `cutout.mp4`, `.webm`: that film without its background: colors on the left half, how solid each point is on the right. `cutout-quiet.*` and `cutout.jpg` show Matt waiting. If the film is ever cut anew, `SHOTS`, `ENDS` and `CUE` (the second the window lights up) go with it
  - `interview.mp4`, `.webm`, `.jpg`: the same interview as an ordinary film, for browsers without the hall and for visitors who have turned motion off. `interview.vtt` has the captions of both
  - `css/flat.css`, `hall.jpg`: the still version, for browsers without WebGL, a graphics card or JavaScript, and for high-contrast themes
  - `hall.jpg` (1600 × 900) and `og.jpg` (1200 × 630, for shared links) are pictures of the opening, and `amber.webp` is the slab of glass that the buttons are cut from
  - `fonts/`: Newsreader for headings and for what is said aloud, Instrument Sans for everything else, both of them variable fonts, and Cinzel for the name in the wall, with no other letters than those of that name. All are under the SIL Open Font License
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
