// Where the viewer stands, and what time of day it is, at every point of the scroll: out on the water before the window, up and over to
// look straight down on the stepping stones, back to the window and closer to it, then a step away as the light goes. And the way there, when they are flown.
import { BELOW, CAPITAL } from "./carving.js?v=22";
import { DESK } from "./desk.js?v=22";
import { HALL } from "./hall.js?v=22";
import { look, unit } from "./scene.js?v=22";
import { HIGH } from "./stones.js?v=22";

const clamp = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); }, gentle = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const HEIGHT = 12;                        // how high the viewer hangs over the stones
const RAD = Math.PI / 180, GLASS = 0.12;  // where the glass stands along the nave

/**
 * A pose is where the eye is, how far it looks down (0 level, 1 straight down) and its lens. Before the window the eye
 * never tilts: the lens is shifted instead, as architectural photographers do, so the wheel stays a true circle.
 * `x` and `line` say where the hub goes, which is where the wall meets the water, and `size` how far the glass reaches from it, as shares of the picture.
 */
function facing(at, aspect, { x, line, size }) {
    const D = at[2] - GLASS, hy = HALL.glass / D / (2 * size), hx = hy * aspect;
    return { at, down: 0, lens: [hx, hy, -at[0] / D - (2 * x - 1) * hx, -at[1] / D - (1 - 2 * line) * hy] };
}
const blend = (a, b, t, tilt = t) => ({ at: a.at.map((v, i) => mix(v, b.at[i], t)), down: mix(a.down, b.down, tilt), lens: a.lens.map((v, i) => mix(v, b.lens[i], t)) });

const { seat } = HALL, REACH = 0.58, EYES = 0.42;           // meters from the desk to the top of the head of the one who sits at it, and to their eyes
/**
 * The viewer before the one who is interviewed, `far` meters away. For each of those meters they stand `side` meters to the right and `low` meters below the other's eyes. In shares
 * of the picture, `reach` is how tall the other is from the desk up, `across` where their middle goes, and `edge` how far down the far edge of the desk.
 */
function before(aspect, { far, side, low, reach, across, edge }) {
    const hy = REACH / (2 * far * reach), hx = hy * aspect, y = seat.top + EYES - low * far;
    return { at: [seat.x + side * far, y, seat.z + far], down: 0, lens: [hx, hy, -side - (2 * across - 1) * hx, (seat.top - y) / (far - DESK.behind) - (1 - 2 * edge) * hy] };
}
/** What before() would have been given for a pose. */
function framing({ at: [x, y, z], lens: [hx, hy, sx, sy] }) {
    const far = z - seat.z, side = (x - seat.x) / far;
    return { far, side, low: (seat.top + EYES - y) / far, reach: REACH / (2 * hy * far), across: ((-side - sx) / hx + 1) / 2, edge: (1 - ((seat.top - y) / (far - DESK.behind) - sy) / hy) / 2 };
}
/** From one framing to another. What grows does so by the same share every moment, as things do for someone walking up to them. */
const between = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, k === "far" || k === "reach" ? a[k] * (b[k] / a[k]) ** t : mix(a[k], b[k], t)]));

// The camera's part in the interview: when each shot begins, in seconds, and the framing it opens and closes with. They all lean in a little.
const ENDS = 55;
const SHOTS = {
    wide: [
        [0, { far: 3.35, side: 0.09, low: 0.075, reach: 0.290, across: 0.44, edge: 0.62 }, { far: 2.45, side: 0.13, low: 0.035, reach: 0.400, across: 0.43, edge: 0.77 }],
        [22.9, { far: 1.75, side: 0.10, low: 0.030, reach: 0.565, across: 0.47, edge: 0.86 }, { far: 1.55, side: 0.09, low: 0.030, reach: 0.640, across: 0.48, edge: 0.89 }],
        [31.74, { far: 3.70, side: 0.05, low: 0.080, reach: 0.262, across: 0.46, edge: 0.63 }, { far: 2.35, side: 0.08, low: 0.035, reach: 0.420, across: 0.46, edge: 0.78 }],
    ],
    tall: [
        [0, { far: 3.10, side: 0.04, low: 0.050, reach: 0.235, across: 0.50, edge: 0.56 }, { far: 2.40, side: 0.05, low: 0.030, reach: 0.300, across: 0.50, edge: 0.62 }],
        [22.9, { far: 1.80, side: 0.05, low: 0.030, reach: 0.380, across: 0.50, edge: 0.67 }, { far: 1.60, side: 0.05, low: 0.030, reach: 0.420, across: 0.50, edge: 0.68 }],
        [31.74, { far: 3.50, side: 0.03, low: 0.055, reach: 0.210, across: 0.50, edge: 0.56 }, { far: 2.40, side: 0.04, low: 0.030, reach: 0.300, across: 0.50, edge: 0.62 }],
    ],
};

export function camera({ at, down, lens }) {
    const a = down * Math.PI / 2;
    return look(at, [0, -Math.sin(a), -Math.cos(a)], lens, [0, Math.cos(a), -Math.sin(a)]);
}

/** How far the glass reaches from its hub on a tall screen, and how low that lies there and beside the words, in shares of its height. The stylesheet uses the same numbers. */
const TALL = { size: (aspect) => Math.min(0.42 * aspect, 0.25), opening: 0.47, close: (size) => 0.045 + 1.17 * size };

/** `page` holds the measured page, in pixels: W, L (one screen), and where each part begins and ends. `still` cuts between places instead of flying. */
export function createTour(page, still) {
    const { name, W, L, tall, hero, words, floor, how, contact, stones } = page, aspect = W / L;
    const meter = tall ? W / 8.9 : Math.max(W / 16, 64);       // pixels to a meter of floor
    const size = TALL.size(aspect), edge = Math.min(0.6, Math.max(0.36, (words + 14) / W)), rest = 1 - edge;       // beside the words the wheel has what they leave it
    const first = tall ? facing([0, 1.2, 25], aspect, { x: 0.5, line: TALL.opening, size }) : facing([0, 1.2, 25], aspect, { x: 0.5, line: 0.622, size: Math.min(0.366, 0.232 * aspect) });
    const near = tall ? TALL.close(size) : 0.56, close = tall ? facing([0, 1.2, 21], aspect, { x: 0.5, line: near, size }) : facing([0, 1.2, 17], aspect, { x: edge + rest * 0.52, line: near, size: Math.min(0.5, rest * aspect / 2.2) });
    const back = tall ? close : facing([0, 1.2, 19], aspect, { x: edge + rest * 0.53, line: 0.58, size: Math.min(0.44, rest * aspect / 2.5) });

    /** The name in the wall stands right where the page has it in the opening. How tall its capitals are, and how high up their feet stand, in meters. */
    const { at: [, eye, far], lens: [, high, , up] } = first, D = far - HALL.face, carving = { tall: name.size * CAPITAL * 2 * D * high / L, foot: eye + D * (up + high * (1 - 2 * (name.bottom - BELOW * name.size) / L)) };

    /** Where the one who is interviewed sits. `there` is how much of them shows. */
    const opening = framing(first), sits = (there) => ({ at: [seat.x, seat.top, seat.z], there });
    /** The viewer `t` seconds into the interview, or `near` of the way there from the opening: low over the water. */
    function interview(t, near) {
        const shots = SHOTS[tall ? "tall" : "wide"], i = Math.max(0, shots.findIndex((_, k) => k === shots.length - 1 || t < shots[k + 1][0])), [from, a, b] = shots[i];
        const shot = between(a, b, clamp((t - from) / ((shots[i + 1]?.[0] ?? ENDS) - from)));
        shot.edge = Math.min(shot.edge, 1 - 126 / L);           // what is said and the buttons stand over the desk below it, never on them
        if (near >= 1) return { pose: before(aspect, shot), seat: sits(1) };
        const way = between(opening, shot, near);
        way.low += 0.22 * near * (1 - near);
        return { pose: before(aspect, way), seat: sits(1) };
    }

    // Scroll positions where one part hands over to the next.
    const leave = hero.bottom - L * 0.98, land = floor.top - L, rise = floor.bottom, arrive = how.top - L * 0.02;
    const darken = how.bottom - L * 0.6, home = tall ? contact.top : contact.top - L * 0.3;
    const along = (from, to, S) => clamp((S - from) / (to - from)), cut = (t) => (still ? Math.round(t) : t);

    /** The way the light travels, as height and side in degrees: level with the viewer in the opening, steeper while they are over the stones. */
    const DAWN = [4, 0], NOON = tall ? [14, 3] : [17, 5], LATE = tall ? [14, -3] : [16, -6], LAST = [5, -2];
    function ray([a, b], [c, d], t) {
        const up = mix(a, c, t) * RAD, side = mix(b, d, t) * RAD;
        return [-Math.sin(side) * Math.cos(up), -Math.sin(up), Math.cos(side) * Math.cos(up)];
    }
    const sun = (f) => ray(NOON, LATE, f);
    /** The viewer hangs over the middle of the pool of light, but never so near the window that the desk comes into view. */
    const stand = (s) => Math.max(2.6 * s[2] / -s[1], L / meter / 2 + 4.1);
    const over = (z) => ({ at: [0, HEIGHT + HIGH, z], down: 1, lens: [W / meter / 2 / HEIGHT, L / meter / 2 / HEIGHT, 0, 0] });

    // The floor is one long strip that slides under the light. A point of the page lies `meter` pixels per meter along it.
    const start = land + L / 2 - stand(sun(0)) * meter, strip = (Y) => (Y - start) / meter;
    const gone = strip(floor.bottom), atRise = strip(rise + L / 2) - stand(sun(1)), end = HALL.bay * Math.ceil(Math.max(atRise, gone) / HALL.bay);

    // Someone who looks down on them from above would see how flat they are, so by then they have left. Their desk goes once it is out of sight.
    const seated = (place) => ({ ...place, seat: place.down > 0.96 ? null : sits(1 - smooth((place.down - 0.12) / 0.2)) });
    const at = (S) => seated(spot(S));
    /**
     * The way of a flight while the page scrolls `from` one place `to` another: the place for every point of that scroll. It goes straight there. Whatever lies between the two on the page is
     * left out, or it would all rush by. If the viewer was still on another, `old` says which `way` that was and where it went `to`: they go on along it for a little, and turn off without a jolt.
     */
    function way(from, to, old) {
        const a = old ? old.way(from) : at(from), left = old && old.to - from, b = at(to), ahead = Math.sign(to - from), bay = HALL.bay;
        if (a.down === 1 && b.down === 1) return at;
        // Only the floor slides a little. The nave looks the same from every bay, so any number of them can be left out, unless there are stones to see at both ends. Those keep pace with the page.
        const gone = ahead * (b.walked - a.walked), least = a.down || b.down ? 5 : -bay / 2, slide = a.rise && b.rise ? gone : gone - bay * Math.floor((gone - least) / bay);
        const n = slide ? Math.max(1, Math.abs((to - from) / meter / slide)) : 1, slid = (u) => (b.rise ? b.walked - ahead * slide * (1 - u ** n) : a.walked + ahead * slide * (1 - (1 - u) ** n));
        // Stones that go toward the window, or come from there, pass where the desk stands. They keep under water while it is in sight.
        const sinks = ahead > 0 ? [0, 0.12] : [0.05, 0.55], rises = ahead > 0 ? [0.42, 0.92] : [0.86, 0.99];
        return (S) => {
            const c = left ? old.way(from + left * Math.tanh((S - from) / left)) : a, u = along(from, to, S), t = gentle(u);
            return seated({
                sun: unit(c.sun.map((v, i) => mix(v, b.sun[i], t))), dusk: mix(c.dusk, b.dusk, t), beside: mix(c.beside, b.beside, t), down: mix(c.down, b.down, t), glued: false,
                rise: Math.max(c.rise * (1 - along(...sinks, u)), b.rise * along(...rises, u)), walked: left ? mix(c.walked + slid(0) - a.walked, slid(u), t) : slid(u),
                pose: blend(c.pose, b.pose, t, gentle(b.down > a.down ? u * 1.12 - 0.12 : u * 1.12)),
            });
        };
    }
    function spot(S) {
        const passed = along(land, rise, S), light = sun(passed), down = over(stand(light));
        // `beside` is 1 where words stand next to the window or under it, and `rise` is how far the stones are out of the water.
        const out = { passed, sun: light, dusk: 0, beside: 0, walked: 0, down: 0, rise: 0, glued: false };
        if (S < land) {
            const t = cut(along(leave, land, S));
            // The floor already moves at the page's pace when the viewer arrives over it, so there is no jolt.
            const walked = still ? 0 : -(land - leave) / meter * t * t * (1 - t);
            return { ...out, home: !t, walked, sun: ray(DAWN, NOON, smooth(t)), down: smooth(t), rise: clamp((t - 0.42) / 0.5), pose: blend(first, down, smooth(t), smooth(t * 1.12 - 0.12)) };
        }
        if (S <= rise) return { ...out, down: 1, rise: 1, pose: down, glued: true, walked: strip(S + L / 2) - stand(light) };
        if (S < darken) {
            // Keep walking at the pace of the page, then come to rest at the end of a bay.
            const t = cut(along(rise, arrive, S)), pace = (arrive - rise) / meter, walked = t < 1 ? atRise + pace * t * (1 - t) ** 2 + (end - atRise) * t * t * (3 - 2 * t) : end;
            return { ...out, beside: smooth(t), sun: ray(LATE, LAST, smooth(t)), walked, down: 1 - smooth(t), rise: clamp((0.55 - t) / 0.5), pose: blend(down, close, smooth(t), smooth(t * 1.12)) };
        }
        const t = cut(along(darken, home, S)), last = tall ? facing(close.at, aspect, { x: 0.5, line: near + (contact.top - S) / L, size }) : back;
        return { ...out, beside: 1, sun: ray(LAST, LAST, 0), dusk: still ? t : smooth(t), walked: end, glued: tall && t === 1, pose: blend(close, S < home && tall ? close : last, smooth(t)) };
    }
    /** Where the wheel is on the screen, or null when the viewer is not facing it. */
    function wheel({ at: eye, down, lens }) {
        if (down > 0.001) return null;
        const D = eye[2] - GLASS;
        return { x: (1 + (-eye[0] / D - lens[2]) / lens[0]) * W / 2, y: (1 - (-eye[1] / D - lens[3]) / lens[1]) * L / 2, r: HALL.glass / D / lens[1] * L / 2 };
    }
    /** The one who is interviewed, as a box on the screen, or null when they are out of sight. */
    function person({ pose: { at: eye, down, lens }, seat }) {
        if (!seat || down > 0.001) return null;
        const d = eye[2] - seat.at[2], x = (X) => (1 + ((seat.at[0] + X - eye[0]) / d - lens[2]) / lens[0]) * W / 2, y = (Y) => (1 - ((seat.at[1] + Y - eye[1]) / d - lens[3]) / lens[1]) * L / 2;
        const [left, right, top, bottom] = [x(-DESK.long), x(DESK.long), y(REACH), y(-seat.at[1])];
        return right < 0 || left > W || top > L ? null : { left, top, width: right - left, height: bottom - top };
    }
    return { at, way, interview, wheel, person, carving, first, close, stones: stones.map((s) => [(s.left - W / 2) / meter, strip(s.top), (s.right - W / 2) / meter, strip(s.bottom)]) };
}
