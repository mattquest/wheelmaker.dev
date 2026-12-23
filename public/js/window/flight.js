// The glass before it is a window. Every neuron starts as a rough lump hanging in the hall, its outline drawn from
// its own twelve numbers. Most dwindle away while the network learns; the ones it keeps fly home and are leaded in.
import { DYE, crests } from "./glass.js?v=18";
import { MONTHS, random } from "./network.js?v=18";

export const PIECE = 36, AROUND = 64;       // numbers per piece, and points round each outline
const SEAT_Z = 0.122, FLIGHT = 1.35, TAU = Math.PI * 2;
const SETS_OFF = 1.0;                        // when the first piece leaves for its seat
export const HOLDS = 0.5;                    // if the training is slow, time waits here, while the air is still full
// Seconds against training steps. The lumps that are not needed are still dwindling while the first of the others fly home.
const PACE = [[0, 0], [0.9, 18], [1.9, 90], [2.7, 300], [3.6, 480]];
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

// The color of a raw lump, by dye: how much light a thumb's width of it lets through.
const RAW = { blue: [0.006, 0.040, 0.190], ruby: [0.230, 0.005, 0.006], gold: [0.420, 0.200, 0.010], green: [0.012, 0.120, 0.040], murrey: [0.090, 0.012, 0.070], white: [0.30, 0.32, 0.28], azure: [0.020, 0.110, 0.270] };
const PALETTE = ["blue", "blue", "blue", "blue", "ruby", "ruby", "ruby", "gold", "gold", "green", "murrey", "blue", "ruby", "blue", "gold", "ruby", "green", "blue", "white"];
const clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const COS = Array.from({ length: 6 }, (_, h) => Float32Array.from({ length: AROUND }, (_, i) => Math.cos((h + 1) * i / AROUND * TAU)));
const SIN = Array.from({ length: 6 }, (_, h) => Float32Array.from({ length: AROUND }, (_, i) => Math.sin((h + 1) * i / AROUND * TAU)));

const times = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const spin = (x, y, z, angle) => { const s = Math.sin(angle / 2); return [x * s, y * s, z * s, Math.cos(angle / 2)]; };
function toward(a, b, t) {
    const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -t : t;
    const q = a.map((v, i) => v * (1 - t) + b[i] * s), l = Math.hypot(...q);
    return q.map((v) => v / l);
}

/** `clear(x, y, z)` says how freely a piece may hang there, 0 to 1, so the words on the page stay readable. */
export function createFlight(HALL, seed, neurons, clear) {
    const next = random(seed ^ 0xF17E), count = neurons + MONTHS * 4;
    const data = new Float32Array(count * PIECE), outline = new Uint8Array(count * AROUND), lands = new Map();
    let run = null, shown = -1, panes = [];

    const pieces = Array.from({ length: count }, (_, row) => {
        let x, y, z, tries = 0;
        do {
            const a = next() * TAU, r = 0.6 + 5.6 * Math.sqrt(next());
            x = r * Math.cos(a) * 0.86;
            y = HALL.windowY + r * Math.sin(a);
            z = 1.4 + 6.4 * next();
        } while ((y < 1.2 || next() > clear(x, y, z)) && ++tries < 60);
        const axis = [next() - 0.5, next() - 0.5, next() - 0.5], l = Math.hypot(...axis), sides = 5 + Math.floor(next() * 3);
        return {
            row, x, y, z, axis: axis.map((v) => v / l), turn: next() * TAU, rate: (0.25 + 0.5 * next()) * (next() < 0.5 ? -1 : 1), sway: next() * TAU,
            size: 0.27 + 0.30 * next() ** 2.4, own: PALETTE[Math.floor(next() * PALETTE.length)], strength: 1, wobble: Array.from({ length: 12 }, () => (next() - 0.5) * 0.9), pane: null, land: 0,
            breaks: Array.from({ length: sides }, (_, i) => [(i + 0.75 * (next() - 0.5)) / sides * TAU, 0.56 + 0.34 * next()]),
        };
    });
    // Panes that are not neurons (the months, the hub's roundlets, the beads) wait as small plain pebbles.
    pieces.forEach((p) => { if (p.row >= neurons) p.size *= 0.55; });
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
        /** The training so far: `shapes` holds thirteen numbers per neuron at the step now being shown. */
        learn(step, shapes) {
            if (step === shown) return false;
            shown = step;
            run = shapes;
            for (const p of pieces) if (p.row < neurons) { p.strength = run[p.row * 13 + 12]; if (p.strength > 0.002) draw(p); }
            return true;
        },
        /** Gives every pane the piece that will become it, and a moment to land: from the hub outwards, the months last. */
        assign(design) {
            panes = design.panes;
            const order = { hub: [0, 0], input: [0.12, 0.022], petal: [0.36, 0.05], round: [0.80, 0.05], small: [1.24, 0.05], fill: [1.42, 0.022], month: [1.95, 0.085] };
            const seen = {};
            let spare = neurons;
            panes.forEach((pane, i) => {
                const [from, gap] = order[pane.part], nth = seen[pane.part] = (seen[pane.part] ?? -1) + 1;
                const p = pieces[pane.neuron ? pane.neuron.i : spare++];
                p.pane = pane;
                // Rounds the clock within a ring, by angle rather than by the order the design listed them.
                const place = pane.part === "month" ? pane.month : pane.part === "fill" ? nth : Math.round(((pane.angle + TAU) % TAU) / TAU * MONTHS);
                p.land = SETS_OFF + FLIGHT + from + gap * place;
                lands.set(i, p.land);
                draw(p);
            });
            this.end = Math.max(...lands.values());
        },
        /** When pane `i` arrives. */
        landing: (i) => lands.get(i) ?? Infinity,
        /**
         * Writes every piece still in the air at time t, farthest first. They hang and turn by the `clock`; `turn` is how far the wheel has been turned.
         * `lone` is one pane that goes its own way: how far it has flown home, how far it has fallen out again, and how much of it is back in the air.
         */
        at(t, clock, turn, eye, lone) {
            const drift = 0.075 * clock, out = [];
            for (const p of pieces) {
                const apart = lone && p.pane === lone.pane ? lone : null;
                if (p.pane && t >= p.land || apart?.seated) continue;
                const f = apart ? apart.home : p.pane ? clamp(1 - (p.land - t) / FLIGHT) : 0, e = 1 - (1 - f ** 1.6) ** 3;
                // As big as its neuron is strong, but the ones that will be panes never shrink to crumbs.
                const own = p.row < neurons ? Math.min(1.15, Math.sqrt(p.strength / 0.34)) : 0.9, glow = p.pane ? Math.max(own, 0.62) : own * (1 - smooth(t - this.end + 1.6));
                const size = (p.size * glow * (1 - e) + e) * (apart?.back ?? 1);
                if (size < 0.045) continue;
                // Hanging pieces wheel slowly around the axis of the window, and swing in along a spiral.
                const r0 = Math.hypot(p.x, p.y - HALL.windowY), a0 = Math.atan2(p.x, p.y - HALL.windowY) + drift * (1.4 - r0 * 0.12);
                let r = r0 + 0.09 * Math.sin(clock * 0.5 + p.sway), a = a0, z = p.z + 0.12 * Math.sin(clock * 0.37 + p.sway * 2);
                let q = times(spin(...p.axis, p.turn + p.rate * clock), spin(0, 0, 1, p.sway)), form = [0, 5, 0.125, 0.125], mark = [p.row * 1.7, 0, 0], dyes = [0, 0, 0];
                let raw = RAW[p.own], waves = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
                if (p.pane) {
                    const o = p.pane, seatR = Math.hypot(o.x, o.y) * HALL.glass, around = Math.atan2(o.x, o.y) + turn;
                    let swing = (around - a0) % TAU;
                    if (swing < 0) swing += TAU;
                    if (swing > TAU * 0.7) swing -= TAU;
                    a = a0 + swing * e;
                    r = r + (seatR - r) * e;
                    z = z + (SEAT_Z + 0.03 * (1 - f) - z) * e;
                    // It comes in leaning as far as the neuron really leans, then is nudged straight.
                    q = toward(q, spin(0, 0, 1, -(o.angle + turn + o.tilt * (1 - smooth((f - 0.86) / 0.14)))), smooth(f * 1.25));
                    form = [o.kind, o.k, o.R, o.L];
                    mark = [o.seed, o.style, o.month];
                    dyes = o.dyes.map((d) => DYE[d]);
                    raw = RAW[o.dyes[0]].map((v, i) => raw[i] + (v - raw[i]) * smooth(f * 1.6));
                    if (o.neuron) waves = crests(o.neuron, o.angle, o.flip);
                }
                if (apart?.fallen) {
                    z += 1.4 * apart.fallen;
                    q = times(q, spin(...p.axis, 5 * apart.fallen));
                }
                const x = r * Math.sin(a), y = HALL.windowY + r * Math.cos(a) - 14 * (apart?.fallen ?? 0) ** 2, real = smooth((f - 0.58) / 0.36);
                const reach = Math.max(form[2] * (form[0] === 1 ? 1.5 : 1), form[3], 0.02) * size;
                out.push([(x - eye[0]) ** 2 + (y - eye[1]) ** 2 + (z - eye[2]) ** 2, [x, y, z, reach, ...q, ...form, ...mark, (p.row + 0.5) / count, ...dyes, real, ...raw, size, ...waves]]);
            }
            out.sort((a, b) => b[0] - a[0]).forEach(([, v], i) => data.set(v, i * PIECE));
            return out.length;
        },
    };
}
