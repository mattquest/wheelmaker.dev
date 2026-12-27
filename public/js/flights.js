// How a visitor gets around: they name a place, and are flown there. Scrolling, swiping and the keys go to the next one.
// The page is still one long page underneath. A flight only scrolls it, so links, the Tab key and reading aloud work as ever.
const $ = (selector) => document.querySelector(selector), root = document.documentElement;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const TALL = matchMedia("(max-aspect-ratio: 23/20)");
const HEAD = 66, FOOT = 74;           // room for the menu above the words, and for the doors below them

/** `moving()` says whether things may move, `leave()` is called before a place is left, and `arrive()` when another is reached or on its way. */
export function createFlights({ moving, leave, arrive }) {
    const places = [...document.querySelectorAll("[data-name]")].map((node) => ({ node, id: node.id, name: node.dataset.name, words: node.querySelector(".words"), from: 0, to: 0 }));
    const last = places.length - 1, doors = $("#places");
    let here = 0, flight = null, on = false, roams = false;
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
        // Where the words don't fit, in a small window or with large text, the page scrolls as any other does. The menu still flies.
        roams = places.some((p) => p.to - p.from > V * 0.35);
        root.classList.toggle("roams", on && roams);
    }
    const nearest = (S) => { const away = (p) => Math.max(p.from - S, S - p.to, 0); return places.reduce((best, p, i) => (away(p) < away(places[best]) ? i : best), 0); };

    /**
     * The way to `to` in `time` milliseconds. It starts at the speed the viewer already has, takes a fifth of the time to come up to an even one, so that
     * nothing in between rushes by, and two fifths to come to rest.
     */
    function fly(to, time) {
        const from = scrollY, now = performance.now(), v = flight ? flight.speed(now) : 0;
        halt();
        if (!moving() || Math.abs(to - from) < 2) return jump(to);
        const D = to - from, u = v * time, up = 0.2, down = 0.4, even = (D - u * up / 2) / (1 - (up + down) / 2);
        const ease = (x) => x * x * (3 - 2 * x), eased = (x) => x ** 3 - x ** 4 / 2;            // and how far the first has gone by then
        const part = (at) => clamp((at - now) / time, 0, 1);
        const way = (t) => (t < up ? u * t + (even - u) * up * eased(t / up) : t < 1 - down ? (u + even) * up / 2 + even * (t - up) : D - even * down * eased((1 - t) / down));
        const own = flight = {
            from, to, since: now, time, raf: 0,
            /** Pixels a millisecond. */
            speed(at) { const t = part(at); return (t < up ? u + (even - u) * ease(t / up) : even * ease(Math.min(1, (1 - t) / down))) / time; },
            /** The same as a share of the even speed. */
            rush(at) { return Math.min(1, Math.abs(own.speed(at) * time / even)); },
            on(at) {
                const t = part(at);
                jump(from + way(t));
                root.classList.toggle("rushing", t < 0.85);          // by then there is next to nothing left of the way, and what is written there may be read
                if (t === 1) halt();
            },
        };
        root.classList.add("flying", "rushing");
        own.raf = requestAnimationFrame(function step(at) {
            own.on(at);
            if (flight === own) own.raf = requestAnimationFrame(step);
        });
    }
    function halt() {
        if (flight) cancelAnimationFrame(flight.raf);
        flight = null;
        root.classList.remove("flying", "rushing");
    }
    /** To a place, or to the end of it for someone who is coming back. */
    function go(i, { end = false } = {}) {
        if (i < 0 || i > last) return;
        if (i !== here) leave();
        const target = end ? places[i].to : places[i].from, far = Math.abs(target - scrollY) / innerHeight;
        reach(i);
        fly(target, clamp(900 + 700 * far, 900, 2600));
    }
    function reach(i) {
        here = i;
        root.dataset.here = places[i].id;
        offer();
        arrive(i);
    }

    /* ---- The doors ---- */

    function visit(i) {
        if (i !== here) history.pushState(null, "", `${location.pathname}${location.search}${i ? `#${places[i].id}` : ""}`);
        go(i);
    }
    /** The next place, and those after it. In the opening the interview comes first, and has a door of its own on the page. */
    function offer() {
        const next = here < last ? here + 1 : 0, later = here ? places.map((_, i) => i).filter((i) => i > next) : [], some = [next, ...later].slice(0, TALL.matches ? 1 : 3);
        const had = doors.contains(document.activeElement);
        doors.replaceChildren(...some.map((i) => {
            const button = Object.assign(document.createElement("button"), { type: "button", className: here && i === next ? "btn" : "btn plain", textContent: places[i].name });
            button.addEventListener("click", () => visit(i));
            return button;
        }));
        if (had) doors.firstChild.focus({ preventScroll: true });
    }
    const move = (by) => (by > 0 ? visit(Math.min(here + 1, last)) : go(here - 1, { end: true }));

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
        visit(i);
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
        /** The flight that is on, if there is one, with the page taken to where it is at this moment. Whoever draws asks for this first, so that page and picture never part. */
        follow(at) {
            flight?.on(at);
            return flight;
        },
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
            root.dataset.here = "top";
            doors.replaceChildren();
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
