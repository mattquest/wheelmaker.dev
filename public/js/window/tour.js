// Where the viewer stands, and what time of day it is, at every point of the scroll: before the window, up and over to
// look straight down on the floor, back to the window and closer to it, then a step away as the light goes.
import { look } from "./scene.js?v=13";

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

const REACH = 0.58;                       // meters from the edge of the parapet to the top of the head of the one behind it
/**
 * The viewer before the one who is interviewed. In shares of the picture, `size` is how tall the glass is, `reach` how tall they are from the parapet up, `x` and `across`
 * where the middles of the two go, and `edge` how far down the parapet begins. `above` is how steeply the viewer looks down on it.
 */
function before(hall, seat, aspect, { size, reach, x, across, edge, above }) {
    const q = REACH * size / (2 * hall.glass * reach), d = q * (seat.z - 0.12) / (1 - q), D = seat.z + d - 0.12, hy = hall.glass / D / size, hx = hy * aspect;
    const ex = (seat.x / d - 2 * (across - x) * hx) / (1 / d - 1 / D);
    return { at: [ex, seat.top + above * (d - 0.11), seat.z + d], down: 0, lens: [hx, hy, -ex / D - (2 * x - 1) * hx, -above - (1 - 2 * edge) * hy] };
}
/** What before() would have been given for a pose. */
function framing(hall, seat, { at: [ex, ey, ez], lens: [hx, hy, sx, sy] }) {
    const D = ez - 0.12, d = ez - seat.z, above = (ey - seat.top) / (d - 0.11);
    return { size: hall.glass / D / hy, reach: REACH / (2 * hy * d), x: ((-ex / D - sx) / hx + 1) / 2, across: (((seat.x - ex) / d - sx) / hx + 1) / 2, edge: (1 + (above + sy) / hy) / 2, above };
}
/** From one framing to another. What grows does so by the same share every moment, as things do for someone walking up to them. */
const between = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, k === "size" || k === "reach" ? a[k] * (b[k] / a[k]) ** t : mix(a[k], b[k], t)]));

// The camera's part in the interview: when each shot begins, in seconds, and the framing it opens and closes with. They all lean in a little.
const SHOT = { x: 0.5, across: 0.515, above: 0.1 }, ENDS = 51.9;
const SHOTS = {
    wide: [[0, { size: 0.62, reach: 0.50, edge: 0.79 }, { size: 0.66, reach: 0.56, edge: 0.80 }], [22.9, { size: 0.74, reach: 0.72, edge: 0.90 }, { size: 0.76, reach: 0.76, edge: 0.92 }], [28.48, { size: 0.60, reach: 0.44, edge: 0.785 }, { size: 0.66, reach: 0.56, edge: 0.80 }]],
    tall: [[0, { size: 1, reach: 0.40, edge: 0.70 }, { size: 1.04, reach: 0.44, edge: 0.71 }], [22.9, { size: 1.18, reach: 0.55, edge: 0.75 }, { size: 1.20, reach: 0.57, edge: 0.755 }], [28.48, { size: 1, reach: 0.37, edge: 0.69 }, { size: 1.04, reach: 0.42, edge: 0.70 }]],
};

export function camera({ at, down, lens }) {
    const a = down * Math.PI / 2;
    return look(at, [0, -Math.sin(a), -Math.cos(a)], lens, [0, Math.cos(a), -Math.sin(a)]);
}

/** How tall and how low the glass sits on a narrow screen, in shares of its height. The stylesheet uses the same numbers. */
const TALL = { top: 0.035, size: (aspect) => Math.min(0.9 * aspect, 0.44) };

/** `page` holds the measured page, in pixels: W, L (one screen), and where each part begins and ends. `still` cuts between places instead of flying. */
export function createTour(hall, page, still) {
    const { W, L, tall, hero, words, floor, how, contact, slabs } = page, aspect = W / L;
    const meter = tall ? W / 8.9 : Math.max(W / 16, 64);       // pixels to a meter of floor
    const size = TALL.size(aspect), edge = Math.min(0.6, Math.max(0.38, (words + 14) / W));      // the nearest pier is as wide as the words need
    const first = tall ? facing(hall, [0, 1.0, 13.4], aspect, { x: 0.5, top: TALL.top, size }) : beside(hall, aspect, { x: 0.445 * edge + 0.556, top: 0.03, size: 0.68, y: 0.85, z: 10.36, edge });
    const close = tall ? first : beside(hall, aspect, { x: 0.515 + edge / 2, top: 0.05, size: Math.min(0.9, (0.95 - edge) * aspect), y: 1.1, z: 9.96, edge: edge + 0.02 });

    /** Where the one who is interviewed sits. On a wide screen that is right under the wheel, as the opening shows it. */
    const seat = { ...hall.seat, x: tall ? 0 : first.at[0] * (hall.seat.z - 0.12) / (first.at[2] - 0.12) }, opening = framing(hall, seat, first);
    const sits = (move = [0, 0, 0]) => ({ at: [seat.x + move[0], seat.top + move[1], seat.z + move[2]], move });
    /** The viewer `t` seconds into the interview, or `near` of the way there from the opening. */
    function interview(t, near) {
        const shots = SHOTS[tall ? "tall" : "wide"], i = Math.max(0, shots.findIndex((_, k) => k === shots.length - 1 || t < shots[k + 1][0])), [from, a, b] = shots[i];
        const shot = between({ ...SHOT, ...a }, { ...SHOT, ...b }, clamp((t - from) / ((shots[i + 1]?.[0] ?? ENDS) - from)));
        if (!tall) return { pose: before(hall, seat, aspect, near < 1 ? between(opening, shot, near) : shot), seat: sits() };
        // The gallery comes up from below as the viewer rises to it.
        const there = before(hall, seat, aspect, { ...shot, size: shot.size * size }), pose = blend(first, there, near);
        return { pose, seat: sits([0, pose.at[1] - there.at[1] - (1 - near), pose.at[2] - there.at[2]]) };
    }

    // Scroll positions where one part hands over to the next.
    const leave = hero.bottom - L * 0.98, land = floor.top - L, rise = floor.bottom, arrive = how.top - L * 0.02;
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
        const place = spot(S);
        // Nobody sits under the wheel for a viewer who hangs over the floor: by the time they are gone, they are out of sight.
        return { ...place, seat: tall || place.down > 0.4 ? null : sits() };
    }
    function spot(S) {
        const passed = along(land, rise, S), light = sun(passed), down = over(stand(light));
        // `hush` softens the beams on a tall screen while words are passing through them.
        const out = { passed, sun: light, dusk: 0, hush: 0, walked: 0, drift: 0, down: 0, glued: false, slabs: stones };
        if (S < land) {
            const t = cut(along(leave, land, S));
            // The floor already moves at the page's pace when the viewer arrives over it, so there is no jolt.
            const walked = still ? 0 : -(land - leave) / meter * t * t * (1 - t);
            return { ...out, home: !t, walked, drift: -walked, sun: ray(DAWN, NOON, smooth(t)), hush: tall ? 0.45 * (1 - smooth(t * 2)) : 0, down: smooth(t), pose: blend(first, down, smooth(t), smooth(t * 1.12 - 0.12)) };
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
    /** Where the wheel is on the screen, or null when the viewer is not facing it. */
    function wheel({ at: eye, down, lens }) {
        if (down > 0.001) return null;
        const D = eye[2] - 0.12;
        return { x: (1 + (-eye[0] / D - lens[2]) / lens[0]) * W / 2, y: (1 - ((hall.windowY - eye[1]) / D - lens[3]) / lens[1]) * L / 2, r: hall.glass / D / lens[1] * L / 2 };
    }
    /** The one who is interviewed, as a box on the screen, or null when they are out of sight. */
    function person({ pose: { at: eye, down, lens }, seat }) {
        if (!seat || down > 0.001) return null;
        const d = eye[2] - seat.at[2], x = (X) => (1 + ((seat.at[0] + X - eye[0]) / d - lens[2]) / lens[0]) * W / 2, y = (Y) => (1 - ((seat.at[1] + Y - eye[1]) / d - lens[3]) / lens[1]) * L / 2;
        const [left, right, top, bottom] = [x(-0.33), x(0.33), y(REACH), y(0)];
        return right < 0 || left > W || top > L ? null : { left, top, width: right - left, height: bottom - top };
    }
    /** Which piece of stone lies behind a point of the screen, for carving a heading there: the pier or wall being faced, or the floor below. */
    function stone(x, y, floor, { pose }) {
        if (floor) return { uFloor: 1, uMeter: meter, uOrigin: [(x - W / 2) / meter, 0, pose.at[2] + (y - L / 2) / meter] };
        return { uFloor: 0, uMeter: tall ? W / 6 : 220, uOrigin: tall ? [-7, 6, 1.6] : [-6, 6.6, 8] };
    }
    return { at, interview, wheel, person, stone, first };
}
