// How a visitor gets around: they ask a question, or name a place, and are flown there. Scrolling, swiping and the keys go to the next one.
// The page is still one long page underneath. A flight only scrolls it, so links, the Tab key and reading aloud work as ever.
const $ = (selector) => document.querySelector(selector), root = document.documentElement;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const TALL = matchMedia("(max-aspect-ratio: 23/20)");
const HEAD = 66, FOOT = 74;           // room for the menu above the words, and for the questions below them

/** `moving()` says whether things may move, `leave()` is called before a place is left, and `arrive()` when another is reached or on its way. */
export function createFlights({ moving, leave, arrive }) {
    const places = [...document.querySelectorAll("[data-question], [data-name]")].map((node) => ({ node, id: node.id, question: node.dataset.question, name: node.dataset.name ?? `“${node.dataset.question}”`, words: node.querySelector(".words"), from: 0, to: 0 }));
    const last = places.length - 1, asked = $("#asked"), questions = $("#questions");
    let here = 0, flight = null, on = false, roams = false, hush = 0;
    const jump = (top) => scrollTo({ top, behavior: "instant" });

    /** Notes where the places are. One with more words than fit goes from `from` to `to`. */
    function measure() {
        const V = innerHeight, most = Math.max(0, document.body.offsetHeight - V);
        for (const p of places) {
            const r = p.node.getBoundingClientRect(), top = r.top + scrollY, bottom = top + r.height;
            if (!p.node.closest(".floor")) [p.from, p.to] = [top, bottom - V];
            else if (r.height <= V - HEAD - FOOT) p.from = p.to = (top + bottom - HEAD + FOOT - V) / 2;
            else [p.from, p.to] = [top - HEAD, bottom + FOOT - V];
            p.from = clamp(Math.round(p.from), 0, most);
            p.to = clamp(Math.round(p.to), p.from, most);
        }
        // Where the words don't fit, in a small window or with large text, the page scrolls as any other does. The questions still fly.
        roams = places.some((p) => p.to - p.from > V * 0.35);
        root.classList.toggle("roams", on && roams);
    }
    const nearest = (S) => { const away = (p) => Math.max(p.from - S, S - p.to, 0); return places.reduce((best, p, i) => (away(p) < away(places[best]) ? i : best), 0); };

    /** The smoothest way to `to` in `time` milliseconds that starts at the speed the viewer already has. */
    function fly(to, time, done) {
        const from = scrollY, now = performance.now(), v = flight ? flight.speed(now) : 0;
        halt();
        if (!moving() || Math.abs(to - from) < 2) { jump(to); return done(); }
        const D = to - from, u = v * time, c3 = 10 * D - 6 * u, c4 = -15 * D + 8 * u, c5 = 6 * D - 3 * u;
        const part = (at) => clamp((at - now) / time, 0, 1);
        const own = flight = { since: now, time, raf: 0, speed(at) { const t = part(at); return (u + 3 * c3 * t ** 2 + 4 * c4 * t ** 3 + 5 * c5 * t ** 4) / time; } };
        root.classList.add("flying");
        own.raf = requestAnimationFrame(function step(at) {
            const t = part(at);
            jump(from + u * t + c3 * t ** 3 + c4 * t ** 4 + c5 * t ** 5);
            if (t < 1) return void (own.raf = requestAnimationFrame(step));
            halt();
            done();
        });
    }
    function halt() {
        if (flight) cancelAnimationFrame(flight.raf);
        flight = null;
        root.classList.remove("flying");
    }
    /** To a place, or to the end of it for someone who is coming back. */
    function go(i, { end = false, done = () => {} } = {}) {
        if (i < 0 || i > last) return;
        if (i !== here) leave();
        const target = end ? places[i].to : places[i].from, far = Math.abs(target - scrollY) / innerHeight;
        reach(i);
        fly(target, clamp(900 + 700 * far, 900, 4200), done);
    }
    function reach(i) {
        here = i;
        root.dataset.here = places[i].id;
        root.dataset.area = places[i].question ? "interview" : "";
        offer();
        arrive(i);
    }

    /* ---- The questions ---- */

    const serious = places.map((p, i) => i).filter((i) => i && !places[i].question), funny = places.map((p, i) => i).filter((i) => places[i].question);
    /** The visitor's question, in the air while they are flown to the answer. */
    function ask(i) {
        clearTimeout(hush);
        if (i !== here) {
            asked.textContent = places[i].question ? places[i].name : "";
            asked.classList.toggle("said", Boolean(places[i].question));
            history.pushState(null, "", `${location.pathname}${location.search}${i ? `#${places[i].id}` : ""}`);
        }
        const quiet = () => (hush = setTimeout(() => asked.classList.remove("said"), moving() ? 0 : 1500));
        go(i, { done: quiet });
    }
    /** The next place, and the first of the other area: nobody has to sit through the interview, or go looking for it. */
    function offer() {
        const next = here < last ? here + 1 : 0, other = here && !places[here].question ? serious.filter((i) => i > next) : [serious[0]], some = [...new Set([next, ...other])].slice(0, TALL.matches && next > funny.at(-1) ? 1 : 3);
        const had = questions.contains(document.activeElement);
        questions.replaceChildren(...some.map((i) => {
            const button = Object.assign(document.createElement("button"), { type: "button", className: i === next ? "btn" : "btn plain", textContent: places[i].name });
            button.addEventListener("click", () => ask(i));
            return button;
        }));
        if (had) questions.firstChild.focus({ preventScroll: true });
    }
    const move = (by) => (by > 0 ? ask(Math.min(here + 1, last)) : go(here - 1, { end: true }));

    /* ---- Scrolling, swiping and the keys ---- */

    const listens = () => on && !roams;
    const popover = CSS.supports("selector(:popover-open)"), covered = () => document.querySelector(popover ? "dialog[open], :popover-open" : "dialog[open]");
    let low = 0, wheeled = -Infinity, facing = 0, spent = false, moved = -Infinity;
    addEventListener("wheel", (event) => {
        if (!listens() || event.ctrlKey || covered()) return;
        const box = event.target.closest("textarea");
        if (box && box.scrollHeight > box.clientHeight + 1) return;
        event.preventDefault();
        const by = event.deltaY * [1, 32, innerHeight][event.deltaMode], size = Math.abs(by), way = Math.sign(by), now = event.timeStamp;
        if (!size || Math.abs(event.deltaX) > size) return;
        // A trackpad goes on sending long after the fingers have left it. A new flick shows as a pause, a turn or a sudden push.
        const paused = now - wheeled > 170, turned = way !== facing, fresh = paused || turned || (size > low * 1.7 && size > 24) || (size >= 90 && size >= low);
        wheeled = now;
        low = fresh ? size : low * 0.7 + size * 0.3;
        facing = way;
        if (paused || turned) spent = false;
        if (flight) return void ((turned || (fresh && now - flight.since > flight.time * 0.6)) && move(way));
        const { from, to } = places[here], S = scrollY;
        if (way > 0 ? S < to - 2 : S > from + 2) {         // first the rest of what is written here
            spent = true;
            return jump(clamp(S + by, from, to));
        }
        // While nothing flies, only the clock tells one flick from the next.
        if (!fresh || spent || (now - moved < 600 && !turned)) return;
        moved = now;
        move(way);
    }, { passive: false });

    addEventListener("keydown", (event) => {
        if (!listens() || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || covered() || event.target.closest("input, textarea, select")) return;
        if (event.key === " " && event.target.closest("button, a")) return;
        const by = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, " ": event.shiftKey ? -1 : 1 }[event.key], ends = { Home: 0, End: last }[event.key];
        if (!by && ends === undefined) return;
        event.preventDefault();
        if (event.repeat) return;
        if (ends !== undefined) return go(ends);
        const { from, to } = places[here], S = scrollY;
        if (!flight && (by > 0 ? S < to - 2 : S > from + 2)) return jump(clamp(S + by * innerHeight * 0.5, from, to));
        move(by);
    });

    let finger = null;
    addEventListener("touchstart", (event) => {
        const { clientX: x, clientY: y } = event.touches[0];
        finger = listens() && event.touches.length === 1 && !covered() && (visualViewport?.scale ?? 1) < 1.05 ? { x, y, S: scrollY } : null;
    }, { passive: true });
    addEventListener("touchmove", (event) => {
        if (!finger) return;
        if (event.touches.length > 1) return void (finger = null);
        const { from, to } = places[here];
        if (!flight && to > from) jump(clamp(finger.S + finger.y - event.touches[0].clientY, from, to));
    }, { passive: true });
    addEventListener("touchend", (event) => {
        if (!finger) return;
        const { clientX, clientY } = event.changedTouches[0], up = finger.y - clientY, across = finger.x - clientX, { from, to } = places[here], S = finger.S;
        finger = null;
        if (Math.abs(up) > 40 && Math.abs(up) > Math.abs(across) && (up > 0 ? S >= to - 4 : S <= from + 4)) move(Math.sign(up));
    }, { passive: true });
    addEventListener("touchcancel", () => (finger = null));

    // The Tab key brings the viewer along.
    addEventListener("focusin", ({ target }) => {
        const i = on ? places.findIndex((p) => p.node.contains(target)) : -1;
        if (i < 0 || roams) return;
        requestAnimationFrame(() => {                   // after the browser has scrolled there by itself
            if (flight && i === here) return;
            if (i !== here) { leave(); reach(i); }
            halt();
            jump(clamp(scrollY, places[i].from, places[i].to));
        });
    });
    /** The place a link leads to. The answers a form without script comes back to stand in the letter. */
    const lead = (hash) => { const node = hash.length > 1 && document.getElementById(hash.slice(1)); return node ? places.findIndex((p) => p.node.contains(node)) : -1; };
    document.addEventListener("click", (event) => {
        const link = event.target.closest('a[href^="#"]'), i = on && link && !(event.ctrlKey || event.metaKey || event.shiftKey) ? lead(link.hash) : -1;
        if (i < 0) return;
        event.preventDefault();
        ask(i);
        places[i].node.tabIndex = -1;
        places[i].node.focus({ preventScroll: true });
    });
    addEventListener("popstate", () => on && go(Math.max(0, lead(location.hash))));
    addEventListener("scroll", () => {
        if (!on || !roams || flight) return;
        const i = nearest(scrollY);
        if (i !== here) { leave(); reach(i); }
    }, { passive: true });

    return {
        measure,
        get here() { return places[here].id; },
        get flying() { return Boolean(flight); },
        /** A swipe has turned out to be a hand on the wheel. */
        letGo() { finger = null; },
        start() {
            history.scrollRestoration = "manual";
            const seen = scrollY > 40 ? nearest(scrollY) : 0, i = Math.max(lead(location.hash), 0);
            on = true;
            root.classList.add("flies");
            measure();
            reach(i || seen);
            jump(places[here].from);
        },
        /** Gives the page back to plain scrolling, at the place where the reader was. */
        stop() {
            halt();
            on = roams = false;
            root.classList.remove("flies", "roams");
            questions.replaceChildren();
            asked.classList.remove("said");
            for (const { words } of places) if (words) words.style.opacity = "";
            if (here) places[here].node.scrollIntoView({ behavior: "instant" });
        },
        /** The page has changed shape: the viewer stays at the same place in it. */
        settle() {
            if (!on || flight) return;
            offer();
            if (!roams) jump(clamp(scrollY, places[here].from, places[here].to));
        },
        /** The window has changed size, so a flight would miss. */
        land() {
            if (!on || (!flight && roams)) return;
            halt();
            // A phone's keyboard makes the window smaller, too. The box being filled in must not move away.
            if (!document.activeElement.matches("input, textarea, select")) jump(places[here].from);
        },
        /** Words by the window clear away while someone is flown past them. */
        draw(S) {
            for (const p of places) if (p.words) {
                const off = moving() ? Math.max(p.from - S, S - p.to, 0) / innerHeight : 0, opacity = String(clamp(1.1 - off * 2.6, 0, 1));
                if (p.words.style.opacity !== opacity) p.words.style.opacity = opacity;
            }
        },
    };
}
