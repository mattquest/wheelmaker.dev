// The stepping stones. Everything written about the work stands on one, and each is cut to the size of its words: a rough slab of
// pale stone with worn edges, standing a hand above the water.
import { STONE } from "./hall.js?v=20";
import { random } from "./network.js?v=20";

/** How far their tops stand above the water, in meters. */
export const HIGH = 0.085;
const ROOM = 0.07;                           // how far a stone reaches beyond its words, on every side
// From the middle of a stone to its rim: how far in from the edge, and how high. Feet have worn the rim round.
const WORN = [[0.200, 1], [0.110, 0.985], [0.062, 0.93], [0.032, 0.82], [0.012, 0.64], [0, 0.36], [-0.006, -0.35]];

const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
/** Smooth chance along a line that comes back to where it began after `n` steps. */
function wave(next, n) {
    const v = Array.from({ length: n }, () => next() - 0.5);
    return (t) => { const s = t * n, i = Math.floor(s), f = s - i, e = f * f * (3 - 2 * f); return mix(v[i % n], v[(i + 1) % n], e); };
}
/** The outline of one stone: four corners that are nowhere near square, rounded off, and `n` points evenly along it. */
function outline([x0, z0, x1, z1], next, n) {
    const off = () => 0.10 * next(), wide = x1 - x0, deep = z1 - z0;
    let line = [[x0 - off(), z0 - off()], [mix(x0, x1, 0.3 + 0.4 * next()), z0 - 0.05 * next()], [x1 + off(), z0 - off()], [x1 + 0.05 * next(), mix(z0, z1, 0.3 + 0.4 * next())],
        [x1 + off(), z1 + off()], [mix(x0, x1, 0.3 + 0.4 * next()), z1 + 0.05 * next()], [x0 - off(), z1 + off()], [x0 - 0.05 * next(), mix(z0, z1, 0.3 + 0.4 * next())]];
    // Cutting every corner twice, a little further each time, rounds it.
    for (const by of [0.17, 0.30, 0.45]) line = line.flatMap((p, i) => {
        const q = line[(i + 1) % line.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, t = Math.min(0.25, by / l);
        return [[mix(p[0], q[0], t), mix(p[1], q[1], t)], [mix(q[0], p[0], t), mix(q[1], p[1], t)]];
    });
    const runs = [0];
    line.forEach((p, i) => { const q = line[(i + 1) % line.length]; runs.push(runs[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); });
    const length = runs.at(-1), slow = wave(next, Math.round(length / 0.9)), quick = wave(next, Math.round(length / 0.23));
    return Array.from({ length: n }, (_, k) => {
        const s = k / n * length, i = Math.max(0, runs.findIndex((r) => r > s) - 1), p = line[i], q = line[(i + 1) % line.length], t = (s - runs[i]) / (runs[i + 1] - runs[i] || 1);
        const x = mix(p[0], q[0], t), z = mix(p[1], q[1], t), l = runs[i + 1] - runs[i] || 1, by = 0.075 * slow(k / n) + 0.030 * quick(k / n);
        return [x + (q[1] - p[1]) / l * by, z - (q[0] - p[0]) / l * by, clamp(1 + 1.6 * slow((k / n + 0.37) % 1) + 0.9 * quick((k / n + 0.61) % 1), 0.45, 1.9)];
    });
}

/** Cuts stones for `rects`, each [left, top, right, bottom] in meters of floor. They have the same nine numbers to a point as the hall. */
export function cutStones(rects, detail = 1) {
    const V = [], I = [];
    rects.forEach((rect, s) => {
        const next = random(9176 + s * 131), own = STONE.step + (s * 0.618 + 0.13) % 1 * 0.96, [x0, z0, x1, z1] = [rect[0] - ROOM, rect[1] - ROOM, rect[2] + ROOM, rect[3] + ROOM];
        const n = Math.round(2 * (x1 - x0 + z1 - z0) / 0.075 * detail), edge = outline([x0, z0, x1, z1], next, n), base = V.length / 9, shift = [next() * 40, next() * 40], dish = 0.004 + 0.006 * next();
        const inset = Math.min(0.45, (x1 - x0) / 2, (z1 - z0) / 2), heart = Math.min((x1 - x0), (z1 - z0)) / 2;
        const toward = (x, z, by) => [clamp(x, x0 + by, x1 - by), clamp(z, z0 + by, z1 - by)];
        const rows = [];
        // The top, from its middle outwards: feet have worn a shallow dish into it.
        for (const t of [1, 0.66, 0.33]) rows.push(edge.map(([x, z]) => { const [a, b] = toward(x, z, inset), [c, d] = toward(x, z, heart), l = Math.hypot(a - x, b - z) || 1, f = 0.2 / l, X = mix(x + (a - x) * f, c, t), Z = mix(z + (b - z) * f, d, t); return [X, HIGH - dish * t, Z, (X - (x0 + x1) / 2) * 0.004, 1, (Z - (z0 + z1) / 2) * 0.004]; }));
        WORN.forEach(([into, up], k) => rows.push(edge.map(([x, z, worn]) => {
            const [a, b] = toward(x, z, inset), l = Math.hypot(a - x, b - z) || 1, ox = (x - a) / l, oz = (z - b) / l, by = into * (into > 0 ? worn : 1);
            const [i0, u0] = WORN[Math.max(0, k - 1)], [i1, u1] = WORN[Math.min(WORN.length - 1, k + 1)], run = Math.max((i0 - i1) * worn, 1e-4), fall = (u0 - u1) * HIGH, m = Math.hypot(run, fall);
            return [x - ox * by, HIGH * up, z - oz * by, ox * fall / m, run / m, oz * fall / m];
        })));
        for (const row of rows) for (const [x, y, z, nx, ny, nz] of row) V.push(x, y, z, nx, ny, nz, x + shift[0], z + shift[1], own);
        for (let r = 0; r < rows.length - 1; r++) for (let k = 0; k < n; k++) {
            const a = base + r * n + k, b = base + r * n + (k + 1) % n;
            I.push(a, b, a + n, b, b + n, a + n);
        }
    });
    return { vertices: new Float32Array(V), indices: new Uint32Array(I) };
}
