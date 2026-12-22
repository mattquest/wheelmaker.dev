// Where the viewer stands, and what time of day it is, at every point of the scroll: before the window, up and over to
// look straight down on the floor, back to the window and closer to it, then a step away as the light goes.
import { look } from "./scene.js?v=11";

const clamp = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
const HEIGHT = 12;                        // how high the viewer hangs over the floor
const RAD = Math.PI / 180;

/**
 * A pose is where the eye is, how far it looks down (0 level, 1 straight down) and its lens. Before the window the eye
 * never tilts: the lens is shifted instead, as architectural photographers do, so the wheel stays a true circle.
 * `x`, `top` and `size` say where the glass goes, as shares of the picture.
 */
function facing(hall, at, aspect, { x, top, size }) {
    const D = at[2] - 0.12, hy = hall.glass / D / size, hx = hy * aspect;
    return { at, down: 0, lens: [hx, hy, -at[0] / D - (2 * x - 1) * hx, (hall.windowY - at[1]) / D - (1 - 2 * top - size) * hy] };
}
/** The same, stepping aside until the nearest pier's lit edge falls at `edge`. The dark behind it is the page for the words. */
function beside(hall, aspect, { x, top, size, y, z, edge }) {
    const near = 1 / (z - hall.first - hall.bay), far = 1 / (z - 0.12), hx = hall.glass * far / size * aspect;
    return facing(hall, [(2 * hx * (x - edge) - (hall.half - 1.04) * near) / (near - far), y, z], aspect, { x, top, size });
}
const blend = (a, b, t, tilt = t) => ({ at: a.at.map((v, i) => mix(v, b.at[i], t)), down: mix(a.down, b.down, tilt), lens: a.lens.map((v, i) => mix(v, b.lens[i], t)) });

export function camera({ at, down, lens }) {
    const a = down * Math.PI / 2;
    return look(at, [0, -Math.sin(a), -Math.cos(a)], lens, [0, Math.cos(a), -Math.sin(a)]);
}

/** How tall and how low the glass sits on a narrow screen, in shares of its height. The stylesheet uses the same numbers. */
const TALL = { top: 0.035, size: (aspect) => Math.min(0.9 * aspect, 0.46) };

/** `page` holds the measured page, in pixels: W, L (one screen), and where each part begins and ends. `still` cuts between places instead of flying. */
export function createTour(hall, page, still) {
    const { W, L, tall, hero, words, floor, how, lesson, contact, slabs } = page, aspect = W / L;
    const meter = tall ? W / 8.9 : Math.max(W / 16, 64);       // pixels to a meter of floor
    const size = TALL.size(aspect), edge = Math.min(0.6, Math.max(0.38, (words + 14) / W));      // the nearest pier is as wide as the words need
    const first = tall ? facing(hall, [0, 1.0, 13.4], aspect, { x: 0.5, top: TALL.top, size }) : beside(hall, aspect, { x: 0.445 * edge + 0.556, top: 0.03, size: 0.68, y: 0.85, z: 10.36, edge });
    const close = tall ? first : beside(hall, aspect, { x: 0.515 + edge / 2, top: 0.05, size: Math.min(0.9, (0.95 - edge) * aspect), y: 1.1, z: 9.96, edge: edge + 0.02 });

    // Scroll positions where one part hands over to the next.
    const leave = hero.bottom - L * (tall ? 0.5 : 0.85), land = floor.top - L, rise = floor.bottom, arrive = how.top - L * (tall ? 0.04 : 0.25);
    const darken = how.bottom - L * 0.6, home = tall ? contact.top : contact.top - L * 0.3;
    const along = (from, to, S) => clamp((S - from) / (to - from)), cut = (t) => (still ? Math.round(t) : t);

    /** The way the light travels, as height and side in degrees: steep and from the right in the morning, long and low from the left by evening. */
    const DAWN = tall ? [65, 5] : [44.5, 30], NOON = tall ? [49, 6] : DAWN, LATE = tall ? [42, -7] : [30, -14], LAST = tall ? [58, -6] : [38, -26];
    function ray([a, b], [c, d], t) {
        const up = mix(a, c, t) * RAD, side = mix(b, d, t) * RAD;
        return [-Math.sin(side) * Math.cos(up), -Math.sin(up), Math.cos(side) * Math.cos(up)];
    }
    const sun = (f) => ray(NOON, LATE, f);
    /** The viewer hangs over the middle of the pool of light, but never so near the window that its wall comes into view. */
    const stand = (s) => Math.max(hall.windowY * s[2] / -s[1], L / meter / 2 + 0.4);
    const over = (z) => ({ at: [0, HEIGHT, z], down: 1, lens: [W / meter / 2 / HEIGHT, L / meter / 2 / HEIGHT, 0, 0] });

    // The floor is one long strip that slides under the light. A point of the page lies `meter` pixels per meter along it.
    const start = land + L / 2 - stand(sun(0)) * meter, strip = (Y) => (Y - start) / meter;
    const gone = strip(floor.bottom), atRise = strip(rise + L / 2) - stand(sun(1)), end = hall.bay * Math.ceil(Math.max(atRise, gone) / hall.bay);
    const stones = new Float32Array(20);
    slabs.slice(0, 5).forEach((s, i) => stones.set([(s.left - W / 2) / meter, strip(s.top), (s.right - W / 2) / meter, strip(s.bottom)], i * 4));

    function at(S) {
        const passed = along(land, rise, S), light = sun(passed), down = over(stand(light));
        // `hush` softens the beams on a tall screen while words are passing through them.
        const out = { passed, sun: light, dusk: 0, hush: 0, walked: 0, drift: 0, down: 0, glued: false, slabs: stones };
        if (S < land) {
            const t = cut(along(leave, land, S));
            return { ...out, sun: ray(DAWN, NOON, smooth(t)), hush: tall ? 0.45 * (1 - smooth(t * 2)) : 0, down: smooth(t), pose: blend(first, down, smooth(t), smooth(t * 1.12 - 0.12)) };
        }
        // Whatever stands on the floor by the nearest pier goes by with it, and is met again at the end of the walk.
        if (S <= rise) { const walked = strip(S + L / 2) - stand(light); return { ...out, down: 1, pose: down, glued: true, walked, drift: walked < end / 2 ? -walked : end - walked }; }
        if (S < darken) {
            // Keep walking at the pace of the page, then come to rest at the end of a bay.
            const t = cut(along(rise, arrive, S)), pace = (arrive - rise) / meter, walked = t < 1 ? atRise + pace * t * (1 - t) ** 2 + (end - atRise) * t * t * (3 - 2 * t) : end;
            return { ...out, sun: ray(LATE, LAST, smooth(t)), hush: tall ? smooth(t) : 0, walked, drift: end - walked, down: 1 - smooth(t), pose: blend(down, close, smooth(t), smooth(t * 1.12)) };
        }
        const t = cut(along(darken, home, S)), last = tall ? facing(hall, first.at, aspect, { x: 0.5, top: TALL.top + (contact.top - S) / L, size }) : first;
        return { ...out, sun: ray(LAST, LAST, 0), hush: tall ? 1 : 0, dusk: still ? t : smooth(t), walked: end, glued: tall && t === 1, pose: blend(close, S < home && tall ? first : last, smooth(t)) };
    }
    /** Which two paragraphs about the window the reader is between, and how far along from one to the next. */
    function reading(S) {
        const i = lesson.findIndex((p) => p.at > S);
        return i < 1 ? null : { from: lesson[i - 1].name, to: lesson[i].name, t: (S - lesson[i - 1].at) / (lesson[i].at - lesson[i - 1].at) };
    }
    /** Where the wheel is on the screen, or null when the viewer is not facing it. */
    function wheel({ at: eye, down, lens }) {
        if (down > 0.001) return null;
        const D = eye[2] - 0.12;
        return { x: (1 + (-eye[0] / D - lens[2]) / lens[0]) * W / 2, y: (1 - ((hall.windowY - eye[1]) / D - lens[3]) / lens[1]) * L / 2, r: hall.glass / D / lens[1] * L / 2 };
    }
    /** Which piece of stone lies behind a point of the screen, for carving a heading there: the pier or wall being faced, or the floor below. */
    function stone(x, y, floor, { pose }) {
        if (floor) return { uFloor: 1, uMeter: meter, uOrigin: [(x - W / 2) / meter, 0, pose.at[2] + (y - L / 2) / meter] };
        return { uFloor: 0, uMeter: tall ? W / 6 : 220, uOrigin: tall ? [-7, 6, 1.6] : [-6, 6.6, 8] };
    }
    return { at, reading, wheel, stone, first };
}
