// The glass before it is a window. Every neuron starts as a rough lump that hangs somewhere in the hall, from right before the viewer to the wall at the end of it.
// Its outline is drawn from its own twelve numbers. Most go dark and crumble while the network learns; the ones it keeps fly home and become a field of the wheel.
import { HALL } from "./hall.js?v=21";
import { MONTHS, random } from "./network.js?v=21";

export const PIECE = 24, AROUND = 64;       // numbers per piece, and points round each outline
const LUMP = 0.1375;                         // how far a raw lump reaches from its middle, in window radii, before its own size
const SEAT_Z = 0.222, TAU = Math.PI * 2, HALF = Math.PI / MONTHS;
export const HOLDS = 1.0;                    // if the training is slow, time waits here, while the air is still full
// Seconds against training steps. By the time the first pieces are home, the ones that are not needed have gone.
const PACE = [[0, 0], [1.5, 24], [2.9, 96], [3.9, 220], [5.2, 480]];
// When the first piece is home, and how long after it those of each ring are: from the hub outwards, one month after the other. The months themselves come last.
const FIRST = 3.3, ORDER = { hub: [0, 0], input: [0.16, 0.03], near: [0.50, 0.055], mid: [1.00, 0.055], far: [1.50, 0.055], month: [2.05, 0.11] };
const LEAVES = 1.4;                          // no piece sets out before this
/** When the light breaks: just before the last piece is home. */
export const BREAKS = FIRST + ORDER.month[0] + (MONTHS - 1) * ORDER.month[1] - 0.33;
const CLICK = 0.88;                          // so much of the way is behind a piece when it stands before its seat. Then it goes in
export function stepAt(t, pace = PACE) {
    const i = Math.max(1, pace.findIndex(([s]) => s > t)), [t0, n0] = pace[i - 1], [t1, n1] = pace[i];
    return t >= pace.at(-1)[0] ? Infinity : n0 + (n1 - n0) * (t - t0) / (t1 - t0);
}
export function timeOf(step) {
    const i = PACE.findIndex(([, n]) => n > step);
    if (i < 0) return Infinity;
    const [t0, n0] = PACE[Math.max(0, i - 1)], [t1, n1] = PACE[Math.max(1, i)];
    return t0 + (t1 - t0) * (step - n0) / (n1 - n0);
}

// The color of a raw lump: how much light a thumb's width of it lets through. The colors of the shelf the slabs are cut from, and about as many of each.
const COBALT = [0.010, 0.055, 0.340], AZURE = [0.030, 0.170, 0.420], RUBY = [0.340, 0.008, 0.010], FLAME = [0.700, 0.120, 0.012], AMBER = [0.780, 0.360, 0.040], STRAW = [0.760, 0.560, 0.220], TEAL = [0.010, 0.190, 0.240];
const PALETTE = [COBALT, COBALT, COBALT, COBALT, AZURE, AZURE, RUBY, RUBY, RUBY, RUBY, RUBY, FLAME, FLAME, FLAME, AMBER, AMBER, AMBER, AMBER, STRAW, TEAL], NIGHT = [COBALT, AZURE, COBALT, RUBY], FIRE = [AMBER, STRAW, FLAME, AMBER];
const clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const gentle = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
const COS = Array.from({ length: 6 }, (_, h) => Float32Array.from({ length: AROUND }, (_, i) => Math.cos((h + 1) * i / AROUND * TAU)));
const SIN = Array.from({ length: 6 }, (_, h) => Float32Array.from({ length: AROUND }, (_, i) => Math.sin((h + 1) * i / AROUND * TAU)));

const times = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const turned = ([x, y, z, w], [a, b, c]) => { const u = 2 * (y * c - z * b), v = 2 * (z * a - x * c), s = 2 * (x * b - y * a); return [a + w * u + y * s - z * v, b + w * v + z * u - x * s, c + w * s + x * v - y * u]; };
const spin = (x, y, z, angle) => { const s = Math.sin(angle / 2); return [x * s, y * s, z * s, Math.cos(angle / 2)]; };
function toward(a, b, t) {
    const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -t : t;
    const q = a.map((v, i) => v * (1 - t) + b[i] * s), l = Math.hypot(...q);
    return q.map((v) => v / l);
}

/** A neuron's six waves as seen from where it sits (0 points outward), scaled so its crests reach 1: cos then sin. */
function crests(o, angle, flip) {
    const c = [], s = [];
    let size = 0;
    for (let h = 1; h <= 6; h++) {
        const a = h * angle, x = o.cos[h - 1], y = o.sin[h - 1];
        c.push(flip * (x * Math.cos(a) + y * Math.sin(a)));
        s.push(flip * (y * Math.cos(a) - x * Math.sin(a)));
        size += (x * x + y * y);
    }
    const f = 1 / (Math.sqrt(size) || 1);
    return [...c, ...s].map((v) => v * f);
}

/** What falls off the glass goes to `sparks`. */
export function createFlight(seed, neurons, sparks) {
    const next = random(seed ^ 0xF17E), count = neurons + MONTHS * 2;
    const data = new Float32Array(count * PIECE), outline = new Uint8Array(count * AROUND), lands = new Map();
    let run = null, shown = -1, panes = [];

    // The last twelve will be the months. They hang nearest to the viewer, and are the last to leave.
    const pieces = Array.from({ length: count }, (_, row) => {
        const axis = [next() - 0.5, next() - 0.5, next() - 0.5], l = Math.hypot(...axis), sides = 5 + Math.floor(next() * 3), last = row >= count - MONTHS, shelf = last ? NIGHT : row >= neurons ? FIRE : PALETTE;
        return {
            row, last, x: 0, y: 1, z: 1, axis: axis.map((v) => v / l), turn: next() * TAU, rate: (0.2 + 0.4 * next()) * (next() < 0.5 ? -1 : 1), sway: next() * TAU,
            size: last ? 0.24 + 0.12 * next() : 0.13 + 0.34 * next() ** 2.6, own: shelf[Math.floor(next() * shelf.length)], strength: 1, wobble: Array.from({ length: 12 }, () => (next() - 0.5) * 0.9), pane: null, land: 0, takes: 1, from: 0, eaten: null, wet: null,
            breaks: Array.from({ length: sides }, (_, i) => [(i + 0.75 * (next() - 0.5)) / sides * TAU, 0.56 + 0.34 * next()]),
        };
    });
    pieces.forEach(draw);

    /** Writes a piece's outline as distances from its middle, in 64 directions: its neuron's wave, broken off along a few straight edges. */
    function draw(p) {
        let w = p.wobble, pure = 0.3;
        if (run && p.row < neurons) {
            const at = p.row * 13, own = run.subarray(at, at + 12);
            w = crests({ cos: own, sin: own.subarray(6) }, p.pane?.angle ?? 0, p.pane?.flip ?? 1);
            pure = Math.max(...COS.map((_, h) => w[h] ** 2 + w[h + 6] ** 2));
        }
        // The cleaner its wave, the deeper its lobes and the fewer its broken edges: a shard turns into a clover leaf.
        const depth = 0.07 + 0.27 * pure ** 1.5, whole = 1.6 * smooth((pure - 0.45) / 0.45);
        for (let i = 0; i < AROUND; i++) {
            let v = 0;
            for (let h = 0; h < 6; h++) v += w[h] * COS[h][i] + w[h + 6] * SIN[h][i];
            const broken = Math.min(...p.breaks.map(([at, far]) => (far + whole) / Math.max(0.05, Math.cos(i / AROUND * TAU - at))));
            outline[p.row * AROUND + i] = 255 * clamp(Math.min(0.97 - depth + depth * v, broken));
        }
    }

    return {
        data, outline, end: Infinity,
        /**
         * Hangs the glass through the whole hall for someone who stands `at` a place and looks through a `lens`: some of it right before them, most of it far away. They begin some meters
         * further `back`, and pass some of it on their way. On a screen of W by L pixels it keeps clear of the `words`, and the nearest pieces frame the window instead of hiding it.
         * So many are `great`: bigger than the rest, and so near that they could be touched.
         */
        hang({ at: [X, Y, Z], back, lens: [hx, hy, sx, sy], W, L, words }, great) {
            const next = random(seed ^ 0x4A17), near = [], D = Z - 0.12, scale = L / 2 / hy;                      // pixels to a meter, a meter away
            const on = (x, y, d) => [(1 + ((x - X) / d - sx) / hx) * W / 2, (1 - ((y - Y) / d - sy) / hy) * L / 2], hub = on(0, 0, D), wheel = HALL.glass * scale / D;
            const outside = ([x, y], { left, top, right, bottom }) => Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
            const spot = (x, y, d, r) => { const [a, b] = on(x, y, d), s = r * scale / d; return { left: a - s, right: a + s, top: b - s, bottom: b + s }; };
            const keep = [...words, spot(HALL.seat.x, HALL.seat.top + 0.3, Z - HALL.seat.z, 0.55), spot(-0.37 * HALL.glass, 0.43 * HALL.glass, D, 0.55)];       // the words, whoever sits at the desk, and the moon
            /** How well it can be seen at a point of the screen, r pixels large: less than nothing where it is in the way. */
            const free = (here, r) => Math.min(Math.min(...keep.map((box) => outside(here, box))) / r - 1.2, 1.6 * (Math.hypot(here[0] - hub[0], here[1] - hub[1]) / wheel - 0.55 - 0.8 * r / wheel));
            for (const p of pieces) {
                const pick = next(), group = p.last || pick < 0.035 ? 0 : pick < 0.19 ? 1 : 2, first = !group && !p.last && great-- > 0;
                if (first) p.size = Math.max(p.size, 0.26 + 0.12 * next());
                const reach = LUMP * HALL.glass * p.size;
                let best = -Infinity;
                for (let i = 0; i < (group ? 16 : 80); i++) {
                    // How far from where the viewer is at first. As many in every doubling of the distance near them, and more toward the window.
                    const d = group === 0 ? (p.last ? back + 1.7 + 3.1 * next() : first ? 1.35 * 1.9 ** next() : 2.6 * 2.6 ** next()) : group === 1 ? 5.5 * 2.3 ** next() : mix(12.5, D + back - 1.2, next()), r = reach * scale / d;
                    const x = X + d * (sx + (2 * next() - 1) * 1.02 * hx), y = Y + d * (sy + (2 * next() - 1) * 1.02 * hy), here = on(x, y, d);
                    if (y < 0.3 + reach || y > 9 || Math.abs(x) > 6.7) continue;
                    let score;
                    if (group) score = Math.min(0, Math.min(...keep.map((box) => outside(here, box))) / r - 1.1);
                    else {
                        // Those that hang near are seen as big as a hand held out, so each gets a place of its own. The last ones to leave stay in sight until then.
                        const e = d - back, there = on(x, y, e), s = reach * scale / e, edge = Math.min(there[0], W - there[0], there[1], L - there[1]) / s;
                        score = Math.min(free(here, r), 0.8 * Math.min(...near.map((o) => Math.hypot(here[0] - o[0], here[1] - o[1]) / (r + o[2])), 2), p.last ? Math.min(free(there, s), edge) : 2);
                    }
                    if (score > best) { best = score; Object.assign(p, { x, y, z: Z + back - d }); }
                    if (group && score === 0) break;
                }
                if (!group) near.push([...on(p.x, p.y, Z + back - p.z), reach * scale / (Z + back - p.z)]);
                p.from = Z + back;
                p.takes = 1.35 + 1.05 * clamp((p.z - 2) / 19);
                p.eaten = p.wet = null;
            }
        },
        /** The training so far: `shapes` holds thirteen numbers per neuron at the step now being shown. */
        learn(step, shapes) {
            if (step === shown) return false;
            shown = step;
            run = shapes;
            for (const p of pieces) if (p.row < neurons) { p.strength = run[p.row * 13 + 12]; if (p.strength > 0.002) draw(p); }
            return true;
        },
        /** Gives every pane the piece that will become it, and a moment to land. */
        assign(design) {
            panes = design.panes;
            let spare = neurons;
            panes.forEach((pane, i) => {
                const [from, gap] = ORDER[pane.part], p = pieces[pane.neuron ? pane.neuron.i : spare++];
                // Seen from afar a field is the mean of its slabs. A single piece of glass that color looks washed out, so it gets a deeper one.
                const most = Math.max(...pane.color);
                p.pane = pane;
                p.deep = pane.color.map((v) => most * (v / most) ** 1.7);
                p.land = FIRST + from + gap * Math.round(pane.angle / TAU * MONTHS);
                lands.set(i, p.land);
                draw(p);
            });
            this.end = Math.max(...lands.values());
        },
        /** Sparks fly from the edges of pane `i` as it goes in. */
        strike(i, turn) {
            const { part, angle, from, to } = panes[i], { dice } = sparks, hub = part === "hub";
            for (let n = 12; n > 0; n--) {
                const a = angle + turn + (hub ? Math.PI : HALF) * (2 * dice() - 1), r = (hub || dice() < 0.5 ? to : from) * HALL.glass, speed = 0.5 + 0.9 * dice();
                if (r * Math.cos(a) < 0.04) continue;
                sparks.fling([r * Math.sin(a), r * Math.cos(a), SEAT_Z + 0.06], [Math.sin(a) * speed + 0.6 * (dice() - 0.5), Math.cos(a) * speed + 0.6 * (dice() - 0.5), 0.3 + 1.6 * dice()], [2.6, 1.9, 1.1], 0.010 + 0.022 * dice() ** 2, 0.4 + 0.6 * dice());
            }
        },
        /** The last one is in. Sparks fly from the whole rim, the sun lights up the glitter that still hangs in the hall, and a wave runs over the water toward the viewer. */
        finale(far) {
            const { dice } = sparks, bright = () => { const hue = PALETTE[Math.floor(dice() * PALETTE.length)], most = Math.max(...hue); return hue.map((v) => 1.3 + 2 * v / most); };
            for (let n = 300; n > 0; n--) {
                const a = (dice() - 0.5) * Math.PI, r = HALL.glass * (0.985 + 0.03 * dice()), speed = 0.4 + 5 * dice() ** 2;
                sparks.fling([r * Math.sin(a), r * Math.cos(a), SEAT_Z + 0.1], [Math.sin(a) * speed, Math.cos(a) * speed + 0.4, 0.6 + 11 * dice() ** 2], bright(), 0.014 + 0.04 * dice() ** 3, 1.2 + 2.2 * dice());
            }
            for (let n = 260; n > 0; n--) {
                const z = mix(1, far, dice() ** 0.7);
                sparks.fling([(dice() - 0.5) * 11, 0.2 + 6 * dice() ** 1.3, z], [0.3 * (dice() - 0.5), 0.25 * dice(), 0.5 * dice()], bright(), 0.006 + 0.012 * dice() ** 2, 1.4 + 2.4 * dice(), z / 24);
            }
            sparks.ring(0, 0.1, 0.32, 9);
        },
        /** When pane `i` arrives. */
        landing: (i) => lands.get(i) ?? Infinity,
        /**
         * Writes every piece still in the air at time t, farthest first. They hang and turn by the `clock`; `turn` is how far the wheel has been turned.
         * `lone` is one pane that goes its own way: how far it has flown home, how far it has fallen out again, and how much of it is back in the air.
         * None hangs further from the window than `clear`, where someone walks up to the desk: it turns to glitter before them.
         */
        at(t, clock, turn, eye, lone, clear = Infinity) {
            const out = [], { dice } = sparks, dt = Math.min(0.1, clock - sparks.now), wave = (clock - 0.25) % 1.4 / 0.75;
            sparks.now = clock;
            for (const p of pieces) {
                const apart = lone && p.pane === lone.pane ? lone : null;
                if (p.pane && t >= p.land || apart?.seated) continue;
                const f = apart ? apart.home : p.pane ? clamp(1 - (p.land - t) / Math.min(p.takes, p.land - LEAVES)) : 0, e = gentle(f / CLICK), click = clamp((f - CLICK) / (1 - CLICK));
                // A neuron shines as brightly as it is strong. The ones that are dropped go dark, and crumble.
                const life = p.row < neurons ? Math.min(1.1, Math.sqrt(p.strength / 0.3)) : 0.8, dropped = p.pane ? 0 : Math.max(smooth((Math.log(0.055) - Math.log(Math.max(p.strength, 1e-6))) / 1.75), smooth((t - this.end + 3.3 - 1.1 * (p.sway / TAU)) / 1.1));
                if (dropped >= 1) continue;
                const grown = smooth((f - 0.42) / 0.44), size = mix(p.size, 1, grown) * (apart?.back ?? 1), D0 = p.from - p.z;
                if (size < 0.02) continue;
                // They drift over from one side to the other with the wheel, and never as far as the water.
                const r0 = Math.hypot(p.x, p.y) + 0.06 * Math.sin(clock * 0.5 + p.sway), a0 = Math.atan(p.x / p.y + 0.045 * clock * clamp(D0 / 9)), z0 = p.z + 0.08 * Math.sin(clock * 0.37 + p.sway * 2);
                let r = r0, a = a0, z = z0;
                let q = times(spin(...p.axis, p.turn + p.rate * clock), spin(0, 0, 1, p.sway)), form = [0, 0, 0, 0], angle = 0, raw = p.own, wide = LUMP;
                if (p.pane) {
                    const o = p.pane, middle = o.part === "hub" ? 0 : (o.from + o.to) / 2, around = o.angle + turn;
                    // To a seat above the water they go over the top, whichever way that is; to one below it they dive.
                    const to = Math.atan2(Math.sin(around), Math.cos(around));
                    a = a0 + (to - a0) * e + 0.35 * Math.sin(Math.PI * e) * (Math.abs(to) < Math.PI / 2 ? 1 : 0);
                    r = mix(r0, middle * HALL.glass, e) + 0.5 * Math.sin(Math.PI * e);
                    // For the eye something goes away evenly when it grows smaller by the same share every moment.
                    const D1 = p.from - SEAT_Z - 0.45;
                    z = p.from - (p.from - z0) * (D1 / (p.from - z0)) ** e - 0.45 * click ** 2;
                    // It comes in leaning as far as the neuron really leans, then is nudged straight.
                    q = toward(q, spin(0, 0, 1, -(o.angle + turn + o.tilt * (1 - smooth((f - 0.80) / 0.14)))), smooth(f * 1.3));
                    form = middle ? [o.from, o.to, middle, HALF] : [-1, o.to, 0, 9];
                    angle = o.angle;
                    raw = p.own.map((v, i) => v + (p.deep[i] - v) * smooth(f * 3.4));                // it catches light as it sets out, in the color it will have
                    wide = Math.max(LUMP, middle ? Math.hypot(o.to * Math.sin(HALF), (o.to - o.from) / 2) : o.to);
                }
                if (apart?.fallen) {
                    z += 1.4 * apart.fallen;
                    q = times(q, spin(...p.axis, 5 * apart.fallen));
                }
                const x = r * Math.sin(a), y = r * Math.cos(a) - 14 * (apart?.fallen ?? 0) ** 2, real = smooth((f - 0.52) / 0.36), away = p.from - z, eaten = Math.max(dropped, smooth((z - clear) / 3));
                if (eaten >= 1 && p.eaten === 1) continue;
                // Every time the network is asked a sum, a light runs through the glass, from the viewer to the window.
                const asked = clock > 0.25 && wave < 1.6 ? Math.exp(-(((away - 1.5 - 25 * wave ** 1.2) / (1.4 + 0.12 * away)) ** 2)) * (1 - smooth((t - 1.4) / 0.6)) : 0;
                const fire = mix(0.35 * life, 0.9, smooth(f * 3)) + 0.8 * asked, reach = wide * size * HALL.glass, hue = raw.map((v) => v / Math.max(...raw));
                /** Throws specks off it, from `rim` (0 at its middle, 1 at its edge) outwards. */
                const shed = (n, rim, speed, bright, small, life) => {
                    for (let i = Math.floor(n + dice()); i > 0; i--) {
                        const b = dice() * TAU, s = mix(rim, 1, dice()) * 0.8, d = turned(q, [Math.sin(b) * s, Math.cos(b) * s, 0]);
                        sparks.fling([x + d[0] * reach, y + d[1] * reach, z + d[2] * reach], d.map((v, k) => v * speed + (dice() - 0.5) * 0.22 + (k === 2 ? -0.25 : 0)), hue.map((v) => (0.12 + 0.88 * v) * bright * (0.3 + 1.4 * dice() ** 2)), small * (0.45 + 1.2 * dice() ** 2), life * (0.6 + 0.8 * dice()));
                    }
                };
                if (p.eaten !== null && eaten > p.eaten) shed((eaten - p.eaten) * (5 + 420 * (reach / away) ** 1.2), 1 - eaten, 0.35, 1.6, 0.006, 1.5);
                if (f > 0.03 && dt > 0 && !apart) shed(38 * dt * (1 - f), 0, 0.1, 1.2, 0.005, 0.9);
                p.eaten = eaten;
                // Where one goes into the water, or comes out of it, there is a ring.
                if (p.wet !== null && p.wet !== y < 0 && f > 0) sparks.ring(x, z, 0.06 + 0.05 * reach);
                p.wet = y < 0;
                if (eaten < 1) out.push([(x - eye[0]) ** 2 + (y - eye[1]) ** 2 + (z - eye[2]) ** 2, [x, y, z, wide * size, ...q, ...form, p.row * 1.7, angle, real, (p.row + 0.5) / count, ...raw, size, fire, eaten, 0, 0]]);
            }
            out.sort((a, b) => b[0] - a[0]).forEach(([, v], i) => data.set(v, i * PIECE));
            return out.length;
        },
    };
}
