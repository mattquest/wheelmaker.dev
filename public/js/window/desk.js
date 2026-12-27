// The desk Matt sits at, and the lamp on it. Both follow real pieces, measured from their photographs.
// The desk: a partners' desk in carved oak, designed by A. W. N. Pugin and made by Gillows about 1855, the pattern used in the
// Palace of Westminster: 74.5 cm high, 162.5 long, 80.5 deep. This one is darker, and a linenfold panel closes its kneehole.
// The lamp: a Tiffany Studios table lamp of about 1915, gilt bronze and pleated glass, with one side to its shade for every month.

/** In meters: half the length and half the depth of the desk's top, how high that is, and how far its near edge is from the one who sits at it. */
export const DESK = { long: 0.8125, deep: 0.4025, high: 0.745, behind: 0.03 };
/** Where the lamp stands on the desk, seen from its middle, how much smaller it is than the one in the photographs, and how high its light hangs. */
export const LAMP = { x: -0.565, z: -0.10, size: 0.76, light: 0.345 };

const HALF = DESK.long - 0.025, DEEP = DESK.deep - 0.022;            // the body under the top
const POST = 0.064, KNEES = 0.3125;                                  // the posts, and half the opening between the pedestals
const FOLD = { wide: 0.08, tall: 0.232 };                            // half the size of a linenfold panel
// Drawers from the top down: where each ends above and below. The first row runs across the whole desk.
const DRAWERS = [[0.7003, 0.6090], [0.5815, 0.4600], [0.4365, 0.3025], [0.2790, 0.1345]];

const mix = (a, b, t) => a + (b - a) * t, turn = (t) => t * 2 * Math.PI;
const arc = (cx, cy, r, from, to, n, q = r) => Array.from({ length: n + 1 }, (_, i) => { const t = mix(from, to, i / n) * Math.PI / 180; return [cx + r * Math.cos(t), cy + q * Math.sin(t)]; });
/** A smooth closed line through points, for t in 0..1. */
function loop(points, t) {
    const n = points.length, s = (t - Math.floor(t)) * n, i = Math.floor(s), f = s - i, [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[(i + k + n) % n]);
    return b.map((v, k) => v + 0.5 * f * (c[k] - a[k] + f * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + f * (3 * (v - c[k]) + d[k] - a[k]))));
}
/** A line through [where, how much] pairs that rise. */
const along = (rows, x) => { let i = 1; while (i < rows.length - 1 && rows[i][0] < x) i++; const [a, p] = rows[i - 1], [b, q] = rows[i]; return mix(p, q, Math.min(1, Math.max(0, (x - a) / (b - a)))); };

/**
 * Makes both with the hall's own `sheet` and `sweep`. Surfaces carry how far they run along the grain and across it. After the
 * point a material's number says which board it is, so no two look cut from the same tree; from .5 up it is quarter-sawn.
 */
export function buildDesk(H, sheet, sweep, STUFF, detail) {
    const cx = H.seat.x, cz = H.seat.z + DESK.behind + DESK.deep, cut = (n) => Math.max(2, Math.round(n * detail));
    // The faces of the desk. On each, `a` runs to the right, `y` up and `out` toward whoever looks at it.
    const front = (a, y, out) => [cx + a, y, cz + DEEP + out], back = (a, y, out) => [cx - a, y, cz - DEEP - out];
    const ends = [(a, y, out) => [cx + HALF + out, y, cz - a], (a, y, out) => [cx - HALF - out, y, cz + a]];
    const knees = [(a, y, out) => [cx - KNEES + out, y, cz - a], (a, y, out) => [cx + KNEES - out, y, cz + a]], recess = (a, y, out) => [cx + a, y, cz - 0.09 + out];
    let boards = 0;
    const oak = (quartered = false) => STUFF.oak + (quartered ? 0.5 : 0) + (boards++ * 0.618 % 1) * 0.49;

    /** A flat piece between four corners, each [a, y, out]: bottom left, bottom right, top left, top right. */
    function flat(face, [p, q, r, s], stuff, { tall = false, nu = 1, nv = 1 } = {}) {
        sheet(nu, nv, (i, j) => { const [a, y, out] = p.map((v, k) => mix(mix(v, q[k], i), mix(r[k], s[k], i), j)); return [...face(a, y, out), tall ? y : a, tall ? a : y]; }, stuff);
    }
    /** A board with its edges taken off, standing `out` from the face and reaching back to `from`. */
    function board(face, a0, a1, y0, y1, out, { from = out - 0.012, soft = 0.0012, stuff = oak(), ...rest } = {}) {
        const ring = (by, at) => [[a0 + by, y0 + by, at], [a1 - by, y0 + by, at], [a1 - by, y1 - by, at], [a0 + by, y1 - by, at]], inner = ring(soft, out), outer = ring(0, out - soft), far = ring(0, from);
        flat(face, [inner[0], inner[1], inner[3], inner[2]], stuff, rest);
        for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; flat(face, [outer[k], outer[n], inner[k], inner[n]], stuff, { tall: rest.tall }); flat(face, [far[k], far[n], outer[k], outer[n]], stuff, { tall: rest.tall }); }
    }
    /** A molding from a0 to a1. Its cross-section runs from the top down, as [out, y]. */
    const molding = (face, a0, a1, section) => sweep(section, 1, (out, y, t) => { const a = mix(a0, a1, t); return [...face(a, y, out), a]; }, oak());

    // ---- The top: an oak frame with mitred corners round a panel of leather, and a molded edge.
    const { long, deep, high } = DESK, edge = 0.0154, border = 0.074, corner = (by, a, b) => [cx + a * (long - by), high, cz + b * (deep - by)];
    const lip = [[-edge, high], ...arc(-edge, high - 0.0084, 0.0088, 90, 0, cut(5), 0.0084), [-0.0074, high - 0.0095], ...arc(-0.0074, high - 0.0169, 0.0074, 88, -90, cut(7)), [-0.045, high - 0.0243]];
    for (const [a, b, c, d] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) {
        const own = oak(true), p = corner(edge, a, b), q = corner(edge, c, d), r = corner(border, a, b), s = corner(border, c, d), side = a === c ? 2 : 0;
        sheet(8, 1, (i, j) => { const at = p.map((v, k) => mix(mix(v, q[k], i), mix(r[k], s[k], i), j)); return [...at, at[side], at[2 - side]]; }, own);
        sweep(lip, 1, (out, y, t) => { const [x0, , z0] = corner(-out, a, b), [x1, , z1] = corner(-out, c, d), at = [mix(x0, x1, t), y, mix(z0, z1, t)]; return [...at, at[side]]; }, own);
    }
    sheet(cut(24), cut(12), (i, j) => { const x = (2 * i - 1) * (long - border), z = (1 - 2 * j) * (deep - border); return [cx + x, high - 0.0006, cz + z, x, z]; }, STUFF.hide);

    // ---- Posts with their corners planed off. The plane stops short of both ends in a hollow and a bead.
    const hollow = (t) => 0.019 * Math.sqrt(1 - (1 - t) ** 2), bead = (t) => 0.019 - 0.007 * Math.sqrt(1 - (2 * t - 1) ** 2), steps = [0, 0.03, 0.12, 0.3, 0.6, 1], beads = [0, 0.05, 0.2, 0.5, 0.8, 0.95, 1];
    const plane = [[0, 0], [0.1045, 0], ...steps.map((t) => [0.1046 + 0.0200 * t, hollow(t)]), [0.1295, 0.019], ...beads.map((t) => [0.1296 + 0.0080 * t, bead(t)]), [0.1378, 0.019], [0.5880, 0.019],
        ...beads.map((t) => [0.5882 + 0.0085 * t, bead(t)]), [0.5969, 0.019], ...steps.toReversed().map((t) => [0.6215 - 0.0200 * t, hollow(t)]), [0.6217, 0], [high - 0.0243, 0]];
    /** `planed` says which of its corners are: front left, front right, back right, back left. */
    function post(x, z, planed) {
        const own = oak(), h = POST / 2, at = [[-h, h], [h, h], [h, -h], [-h, -h]], way = [[1, 0], [0, -1], [-1, 0], [0, 1]], rows = plane.length - 1;
        const spot = (k, by, y) => [cx + x + at[k][0] + by[0], y, cz + z + at[k][1] + by[1]];
        const strip = (from, to) => sheet(1, rows, (i, j) => {
            const s = j * rows, m = Math.min(rows - 1, Math.floor(s)), y = mix(plane[m][0], plane[m + 1][0], s - m), c = mix(plane[m][1], plane[m + 1][1], s - m), p = from(c, y), q = to(c, y);
            return [mix(p[0], q[0], i), y, mix(p[2], q[2], i), y, i * Math.hypot(p[0] - q[0], p[2] - q[2])];
        }, own);
        for (let k = 0; k < 4; k++) {
            const n = (k + 1) % 4, c0 = planed[k] ? 1 : 0, c1 = planed[n] ? 1 : 0, w = way[k], v = way[n];
            strip((c, y) => spot(k, [w[0] * c * c0, w[1] * c * c0], y), (c, y) => spot(n, [-w[0] * c * c1, -w[1] * c * c1], y));
            if (c1) strip((c, y) => spot(n, [-w[0] * c, -w[1] * c], y), (c, y) => spot(n, [v[0] * c, v[1] * c], y));
        }
    }
    const out = HALF - POST / 2, inn = KNEES + POST / 2, near = DEEP - POST / 2;
    post(-inn, near, [1, 1, 0, 0]);
    post(inn, near, [1, 1, 0, 0]);
    post(-out, near, [1, 1, 0, 1]);
    post(out, near, [1, 1, 1, 0]);
    post(-out, -near, [1, 0, 1, 1]);
    post(out, -near, [0, 1, 1, 1]);
    /** A rose let into the wood: five petals round a seeded middle. Its carving is worked out as it is drawn. */
    const rose = (face, a) => sheet(28, 1, (i, j) => { const x = Math.cos(turn(i)) * j, y = Math.sin(turn(i)) * j; return [...face(a + x * 0.0212, 0.671 + y * 0.0212, 0.0004), x, y]; }, STUFF.rose, true);
    for (const a of [-out, -inn, inn, out]) rose(front, a);
    for (const end of ends) for (const a of [-near, near]) rose(end, a);

    // ---- Drawers between their rails, over a plinth with bracket feet.
    const rail = (top, bottom) => [[-0.020, top], [-0.004, top], [-0.004, bottom + 0.0075], [-0.0085, bottom + 0.0068], [-0.0085, bottom + 0.0058], ...arc(-0.0065, bottom + 0.0028, 0.0028, 90, -90, 5), [-0.020, bottom]];
    const frieze = [[0.001, high - 0.0243], [-0.0040, high - 0.0275], [-0.0080, high - 0.0325], [-0.0100, high - 0.0390], [-0.0100, 0.7042], [-0.0135, 0.7038], [-0.0135, 0.7030], ...arc(-0.0105, 0.7016, 0.0013, 90, -90, 3), [-0.020, 0.7003]];
    /** The foot of a pedestal: a bead, and a board cut away underneath between two feet. */
    function plinth(face, a0, a1, from) {
        molding(face, a0, a1, [[from, 0.1345], [-0.004, 0.1345], [-0.004, 0.1172], [-0.0085, 0.1166], ...arc(-0.0050, 0.1118, 0.0046, 90, -90, 6), [-0.0085, 0.1070], [-0.0085, 0.1058], ...arc(-0.0085, 0.1010, 0.0045, 90, 0, 4), [-0.004, 0.0995]]);
        const own = oak(), foot = [[0, 0], [0.0465, 0], [0.0485, 0.008], [0.0515, 0.018], [0.057, 0.0285], [0.066, 0.036], [0.077, 0.0395], [0.092, 0.040], [9, 0.040]], cuts = [0, 0.0465, 0.0485, 0.0515, 0.057, 0.066, 0.077, 0.092].map((v) => v / (a1 - a0)), spots = [...cuts, ...cuts.toReversed().map((v) => 1 - v)];
        const place = (i) => { const s = i * (spots.length - 1), k = Math.min(spots.length - 2, Math.floor(s)); return mix(spots[k], spots[k + 1], s - k); }, under = (t) => along(foot, Math.min(t, 1 - t) * (a1 - a0));
        sheet(spots.length - 1, 1, (i, j) => { const t = place(i), a = mix(a0, a1, t), y = mix(under(t), 0.0995, j); return [...face(a, y, -0.004), a, y]; }, own);
        sheet(spots.length - 1, 1, (i, j) => { const t = place(i), a = mix(a0, a1, t); return [...face(a, under(t), mix(-0.026, -0.004, j)), a, j * 0.022]; }, own);
        flat(face, [[a0, 0, -0.05], [a1, 0, -0.05], [a0, 0.08, -0.05], [a1, 0.08, -0.05]], STUFF.oak);
    }
    const drawer = (a0, a1, [top, bottom]) => board(front, a0 + 0.0012, a1 - 0.0012, bottom + 0.0008, top - 0.0010, -0.0085, { from: -0.021, soft: 0.0010, stuff: oak(true), nu: cut(12), nv: cut(5) });
    for (const s of [-1, 1]) {
        const mid = s * (KNEES + HALF) / 2, a0 = mid - (HALF - KNEES) / 2 + POST, a1 = mid + (HALF - KNEES) / 2 - POST;
        molding(front, a0, a1, frieze);
        DRAWERS.forEach((d, i) => { drawer(a0, a1, d); if (DRAWERS[i + 1]) molding(front, a0, a1, rail(d[1], DRAWERS[i + 1][0])); });
        plinth(front, a0, a1, -0.021);
        flat(front, [[a0, 0.1, -0.021], [a1, 0.1, -0.021], [a0, 0.72, -0.021], [a1, 0.72, -0.021]], STUFF.oak);
        lock(mid, 0.676);
        for (const a of [-0.1015, 0.1015]) pull(mid + a, 0.6675);
        for (const [top] of DRAWERS.slice(1)) { lock(mid, top - 0.0210); pull(mid, top - 0.0610); }
    }
    molding(front, -KNEES, KNEES, frieze);
    drawer(-KNEES, KNEES, DRAWERS[0]);
    molding(front, -KNEES, KNEES, rail(0.6090, 0.5830));
    flat(front, [[-KNEES, 0.583, -0.021], [KNEES, 0.583, -0.021], [-KNEES, 0.72, -0.021], [KNEES, 0.72, -0.021]], STUFF.oak);
    lock(0, 0.676);
    for (const a of [-0.203, 0.203]) pull(a, 0.6675);

    // ---- The ends, the kneehole and the back.
    /** Upright linenfold panels in a frame. The folds are worked out as they are drawn. */
    function folds(face, half, y, base) {
        const gap = (2 * half - 6 * FOLD.wide) / 4;
        board(face, -half, half, y + FOLD.tall, high - 0.0243, -0.006, { nu: 6 });
        board(face, -half, half, base, y - FOLD.tall, -0.006, { nu: 6 });
        for (let i = 0; i < 4; i++) { const a = -half + i * (gap + 2 * FOLD.wide); board(face, a, a + gap, y - FOLD.tall, y + FOLD.tall, -0.006, { tall: true, nv: 6 }); }
        for (let i = 0; i < 3; i++) { const a = (i - 1) * (gap + 2 * FOLD.wide); sheet(4, 8, (u, v) => { const x = (2 * u - 1) * FOLD.wide, h = (2 * v - 1) * FOLD.tall; return [...face(a + x, y + h, -0.014), x, h]; }, STUFF.linen); }
    }
    for (const end of ends) { folds(end, DEEP - POST, 0.425, 0.1345); plinth(end, POST - DEEP, DEEP - POST, -0.021); }
    folds(recess, KNEES, 0.345, 0.0);
    for (const side of knees) for (const [a0, a1] of [[POST - DEEP, -0.10], [-0.10, 0.10]]) board(side, a0, a1, 0.10, 0.583, 0, { tall: true, nu: 3, nv: 5 });
    for (const side of knees) board(side, POST - DEEP, 0.10, 0, 0.10, 0.008, { nu: 6 });
    sheet(4, 4, (i, j) => [cx + (2 * i - 1) * KNEES, 0.583, cz + mix(-0.10, DEEP - 0.021, j), 0, 0], STUFF.oak);
    flat(back, [[-HALF, 0, 0], [HALF, 0, 0], [-HALF, 0.72, 0], [HALF, 0.72, 0]], STUFF.oak);
    // It stands on the bed, a little way under the water. Nobody sees that part, but its reflection would show a crack of light without it.
    for (const [face, half] of [[front, HALF], [back, HALF], [ends[0], DEEP], [ends[1], DEEP]]) flat(face, [[-half, -0.25, 0], [half, -0.25, 0], [-half, 0, 0], [half, 0, 0]], STUFF.oak);

    // ---- Brass: a plate of eight lobes with a stud in each, and a drop handle that hangs from its middle.
    function pull(a, y) {
        const lobes = (t) => 0.0186 + 0.0024 * Math.abs(Math.cos(turn(t) * 4)) ** 0.7, plate = [[0.03, 0.0020], [0.86, 0.0020], [0.97, 0.0014], [1, 0]];
        sheet(cut(64), 3, (i, j) => { const [r, h] = [0, 1].map((k) => { const s = j * 3, m = Math.min(2, Math.floor(s)); return mix(plate[m][k], plate[m + 1][k], s - m); }), l = lobes(i) * r; return [...front(a + l * Math.sin(turn(i)), y + l * Math.cos(turn(i)), -0.0085 + h), l, turn(i)]; }, STUFF.brass);
        const knob = (x, up, r, high_, stuff, n) => sheet(n, 3, (i, j) => { const l = r * Math.cos(j * 1.5), h = high_ * Math.sin(j * 1.5); return [...front(a + x + l * Math.sin(turn(i)), y + up + l * Math.cos(turn(i)), -0.0066 + h), 0, 0]; }, stuff, true);
        for (let k = 0; k < 8; k++) knob(0.0150 * Math.sin(turn(k / 8)), 0.0150 * Math.cos(turn(k / 8)), 0.0021, 0.0018, STUFF.brass + 0.6, 8);
        knob(0, 0, 0.0050, 0.0050, STUFF.brass + 0.6, 12);
        // A square eye holds the handle; the handle is one bent wire, thickest where it is held.
        sheet(cut(16), 6, (i, j) => { const t = turn(j), r = 0.0022; return [...front(a + r * 1.3 * Math.cos(turn(i)), y + (0.0052 + r * Math.sin(turn(i))) * Math.cos(t) * 1.15, 0.0020 + (0.0052 + r * Math.sin(turn(i))) * Math.sin(t)), 0, 0]; }, STUFF.brass + 0.6);
        const wire = [[0, 0.0018], [0.0062, 0.0004], [0.0095, -0.0060], [0.0101, -0.0150], [0.0118, -0.0240], [0.0160, -0.0325], [0.0193, -0.0400], [0.0180, -0.0468], [0.0125, -0.0488], [0.0060, -0.0470], [0, -0.0455]], bent = [...wire, ...wire.slice(1, -1).toReversed().map(([x, h]) => [-x, h])];
        const line = (t) => { const [x, h] = loop(bent, t); return [a + x, y + h, 0.0030 - 0.0058 * Math.min(1, -Math.min(0, h) / 0.044)]; };
        sheet(cut(56), cut(8), (i, j) => {
            const p = line(i), q = line(i + 0.004), d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...d), r = 0.0019 + 0.0005 * Math.min(1, -Math.min(0, p[1] - y) / 0.04), c = r * Math.cos(turn(j)), s = r * Math.sin(turn(j));
            return [...front(p[0] - d[1] / l * c, p[1] + d[0] / l * c, p[2] + s), 0, 0];
        }, STUFF.brass + 0.6, true);
    }
    /** A lock plate: a pierced shield with four horns and a leaf above and below. */
    function lock(a, y) {
        const thin = 0.0016, put = (x, h, up) => [...front(a + x, y + h, -0.0085 + up), Math.hypot(x, h), 1];
        const slab = (outline, middle) => sheet(outline.length, 2, (i, j) => { const n = i * outline.length, m = Math.min(outline.length - 1, Math.floor(n)), [x, h] = outline[m].map((v, e) => mix(v, outline[(m + 1) % outline.length][e], n - m)), k = j < 0.5 ? mix(0.03, 0.93, j * 2) : mix(0.93, 1, j * 2 - 1); return put(mix(middle[0], x, k), mix(middle[1], h, k), j <= 0.5 ? thin : thin * (2 - 2 * j)); }, STUFF.brass);
        const both = (half) => [...half, ...half.toReversed().map(([x, h]) => [-x, h])], M = 8.41e-5;
        slab(both([[8, 200], [34, 192], [54, 168], [62, 140], [96, 128], [104, 92], [100, 66], [122, 46], [140, 26], [130, 2], [140, -20], [122, -42], [104, -66], [104, -100], [98, -138], [64, -146], [52, -172], [32, -192], [8, -201]]).map(([x, h]) => [x * M, h * M]), [0, 0]);
        for (const s of [-1, 1]) for (const [line, wide] of [[[[92, 142], [128, 142], [160, 120], [186, 84]], [30, 29, 23, 5]], [[[92, -122], [132, -132], [172, -126], [204, -92]], [30, 28, 22, 5]]]) sheet(3, 1, (i, j) => {
            const n = i * 3, m = Math.min(2, Math.floor(n)), side = (m) => { const q = line[Math.min(3, m + 1)], o = line[Math.max(0, m - 1)], d = [q[0] - o[0], q[1] - o[1]], l = Math.hypot(...d), w = wide[m] * (2 * j - 1); return [line[m][0] - d[1] / l * w, line[m][1] + d[0] / l * w]; };
            const [x, h] = side(m).map((v, e) => mix(v, side(m + 1)[e], n - m));
            return put(s * x * M, h * M, thin - 0.0002);
        }, STUFF.brass, s < 0);
        for (const h of [158, -160]) sheet(8, 2, (i, j) => { const r = 0.0022 * Math.cos(j * 1.5); return put(r * Math.sin(turn(i)), h * M + r * Math.cos(turn(i)), thin + 0.0014 * Math.sin(j * 1.5)); }, STUFF.brass + 0.6, true);
        // The keyhole: a round hole over a slot.
        sheet(10, 1, (i, j) => { const r = 0.0031 * j; return put(r * Math.sin(turn(i)), 0.0036 + r * Math.cos(turn(i)), thin + 0.0002); }, STUFF.bead, true);
        sheet(1, 1, (i, j) => put((2 * i - 1) * 0.0016, mix(-0.0062, 0.0030, j), thin + 0.0002), STUFF.bead);
    }

    // ---- The lamp. Its numbers are those of the one in the photographs, from the foot up.
    const k = LAMP.size, lx = cx + LAMP.x, lz = cz + LAMP.z, stand = (r, y, t) => [lx + r * k * Math.cos(turn(t)), high + y * k, lz + r * k * Math.sin(turn(t))];
    const turned = (section, n, stuff, wave = () => 0) => sweep(section, cut(n), (r, y, t) => [...stand(r + wave(y, t), y, t), turn(t) * section[0][0]], stuff, true);
    turned([[0.099, 0], [0.1005, 0.004], [0.1000, 0.010], [0.0965, 0.0145], [0.0925, 0.0158], [0.0900, 0.0150], [0.0840, 0.0128], [0.0760, 0.0125], [0.0660, 0.0150], [0.0570, 0.0205], [0.0490, 0.0285], [0.0430, 0.0335], [0.0400, 0.0345],
        ...arc(0.0385, 0.0375, 0.0030, -60, 80, 4), [0.0370, 0.0410], [0.0355, 0.0420], [0.0290, 0.0455], [0.0230, 0.0510], [0.0185, 0.0570], [0.0155, 0.0615], ...arc(0.0148, 0.0650, 0.0030, -80, 80, 4), [0.0135, 0.0690], [0.0135, 0.0770], ...arc(0.0150, 0.0820, 0.0040, -90, 90, 5), [0.0135, 0.0865]], 48, STUFF.bronze);
    const stem = [[0.0865, 0.0135], [0.0960, 0.0158], [0.1080, 0.0181], [0.1220, 0.0197], [0.1360, 0.0203], [0.1560, 0.0199], [0.1860, 0.0186], [0.2260, 0.0168], [0.2760, 0.0150], [0.3200, 0.0141], [0.3400, 0.0142]];
    for (let s = 0; s < 6; s++) sheet(1, stem.length - 1, (i, j) => { const n = j * (stem.length - 1), m = Math.min(stem.length - 2, Math.floor(n)), y = mix(stem[m][0], stem[m + 1][0], n - m), r = mix(stem[m][1], stem[m + 1][1], n - m) * 1.10, p = stand(r, y, (s + 0.5) / 6), q = stand(r, y, (s + 1.5) / 6); return [mix(p[0], q[0], i), p[1], mix(p[2], q[2], i), i * 0.02, y]; }, STUFF.bronze, true);
    turned([[0.0145, 0.3400], ...arc(0.0150, 0.3440, 0.0036, -80, 80, 4), [0.0150, 0.3480], ...arc(0.0150, 0.3530, 0.0045, -90, 90, 5), [0.0110, 0.3580], [0.0080, 0.3700], [0.0080, 0.5650]], 24, STUFF.bronze);
    // The shade: twelve sides of pleated glass between two narrow bands of gathered glass, held in bronze.
    const side = (s, i, r, y) => { const p = stand(r, y, (s - 0.5) / 12), q = stand(r, y, (s + 0.5) / 12); return [mix(p[0], q[0], i), p[1], mix(p[2], q[2], i)]; };
    for (let s = 0; s < 12; s++) {
        const pane = ([r0, y0], [r1, y1], stuff, nu, nv, swell = 0) => sheet(nu, nv, (i, j) => {
            const r = mix(r0, r1, j) + swell * Math.sin(j * Math.PI) * Math.min(1, 6 * Math.min(i, 1 - i)), y = mix(y0, y1, j) + swell * 0.7 * Math.sin(j * Math.PI), wide = 2 * Math.sin(Math.PI / 12) * k * mix(r0, r1, j);
            return [...side(s, i, r, y), (i - 0.5) * wide + s * 0.31, j * Math.hypot(r1 - r0, y1 - y0) * k];
        }, stuff, true);
        pane([0.2360, 0.3765], [0.2262, 0.3945], STUFF.amber + 0.6, 8, 4, 0.0060);
        pane([0.2235, 0.3985], [0.1295, 0.5190], STUFF.amber + 0.2, 1, 6);
        pane([0.1272, 0.5230], [0.1215, 0.5380], STUFF.amber + 0.6, 8, 4, 0.0055);
        // Bars along the ridges and across each side.
        const bar = (from, to, w, up) => sheet(4, 1, (i, j) => { const t = i * Math.PI, p = from.map((v, n) => mix(v, to[n], j)), [x, , z] = p, l = Math.hypot(x - lx, z - lz) || 1; return [p[0] + ((x - lx) / l * up * Math.sin(t) - (z - lz) / l * w * Math.cos(t)) * k, p[1] + up * 0.6 * Math.sin(t) * k, p[2] + ((z - lz) / l * up * Math.sin(t) + (x - lx) / l * w * Math.cos(t)) * k, 0, j]; }, STUFF.bronze, true);
        bar(side(s, 1, 0.2395, 0.3735), side(s, 1, 0.1190, 0.5405), 0.0032, 0.0034);
        for (const [r, y, w] of [[0.2250, 0.3965, 0.0024], [0.1285, 0.5210, 0.0022], [0.1200, 0.5405, 0.0040], [0.2385, 0.3745, 0.0030]]) sheet(1, 4, (i, j) => { const t = (j - 0.5) * Math.PI; return [...side(s, i, r + 0.0022 * Math.cos(t), y + w * Math.sin(t)), i, 0]; }, STUFF.bronze, true);
        // The rim, crimped like the edge of a pie, and the band under the gallery.
        sheet(cut(20), 2, (i, j) => { const w = Math.sin(i * 9 * 2 * Math.PI) * j; return [...side(s, i, 0.2385 + 0.0092 * j + 0.0010 * w, 0.3735 - 0.0045 * j * (2 - j) + 0.0014 * w), i, j]; }, STUFF.bronze, true);
        sheet(1, 1, (i, j) => [...side(s, i, mix(0.1200, 0.1165, j), mix(0.5410, 0.5475, j)), i, j], STUFF.bronze + 0.3, true);
    }
    const flutes = (y, t) => (y > 0.5495 && y < 0.5660 ? 0.0016 * Math.sin(turn(t) * 48) : 0.0008 * Math.sin(turn(t) * 60));
    turned([[0.1080, 0.5470], [0.1150, 0.5475], [0.1160, 0.5490], [0.1090, 0.5500], [0.1040, 0.5530], [0.1005, 0.5570], [0.0985, 0.5610], [0.0982, 0.5645], [0.1000, 0.5668], [0.0975, 0.5676], [0.0940, 0.5665]], 144, STUFF.bronze + 0.3, flutes);
    sheet(cut(48), 5, (i, j) => { const r = mix(0.095, 0.012, j); return [...stand(r, 0.5655 + 0.0080 * Math.sin(j * 1.5) + 0.0010 * Math.abs(Math.sin(turn(i) * 6)) * (1 - j), i), turn(i) * 0.1, j * 0.06]; }, STUFF.amber + 0.6, true);
    turned([[0.0075, 0.5720], [0.0063, 0.5745], [0.0068, 0.5775], [0.0125, 0.5795], [0.0139, 0.5812], [0.0120, 0.5828], [0.0070, 0.5832], [0.0064, 0.5850], [0.0050, 0.5866], [0, 0.5870]], 24, STUFF.bronze + 0.3, (y, t) => (y > 0.578 && y < 0.583 ? 0.0008 * Math.sin(turn(t) * 7) : 0));
}

const g = (x) => x.toFixed(4);
/**
 * What the desk and the lamp are made of. `made` looks at one point: q runs along the grain in x and across it in y, `own` is what
 * came after the point of the material's number, and px how many meters of it a pixel covers. Where nothing is said, q is in meters.
 */
export const stuffs = (STUFF) => `
struct Made{vec3 alb,f0;float rough,dim;vec2 lift;vec3 glow;};      // color, what it mirrors head-on, how rough, how much light its hollows get, how it leans along q, its own light
// Fumed oak under wax. Rows of pores run along the grain, one for every year. Where a board is quarter-sawn the saw has opened the wood's rays, and they cross the grain as pale, silky flecks.
Made oak(vec2 q,float own,float px){float o=fract(own*2.)*7.,lean=q.y*(o-3.)*7.;q+=vec2(o*3.1,o*1.7);
 float slow=vn(q*vec2(1.7,13.)+o)*.6+vn(q*vec2(6.,47.)+o)*.4,sway=vn(q*vec2(3.1,9.)+o)-.5,y=q.y*960.+sway*22.+(vn(q*vec2(11.,70.)+o)-.5)*2.5,row=floor(y),year=h11(row+o*31.),fine=smoothstep(.0011,.00035,px),
  dash=vn(vec2(q.x*(190.+240.*year)+year*57.,row*1.7+o)),pores=smoothstep(.25+.25*year,.50+.25*year,dash)*smoothstep(.46,.14,abs(fract(y)-.5))*(.45+.55*vn(q*vec2(23.,180.)));pores=mix(.24,pores,fine);
 float grain=(vn(vec2(q.x*13.,q.y*240.+sway*6.)+o)-.5)*smoothstep(.0035,.0012,px);
 vec2 w=q*vec2(3.7,9.)+o*5.;float s=q.x*108.+lean+2.6*(vn(w)-.5)+1.0*(vn(w*2.3+7.)-.5)+.26*(vn(q*vec2(31.,60.))-.5),i=floor(s),
  gate=smoothstep(.26,.58,vn(vec2(q.y*15.+h11(i)*31.,i*3.3+o))),wide=(.05+.27*pow(h11(i+o*9.),2.))*gate,ray=step(.5,own)*smoothstep(wide+.06+px*60.,wide-.04-px*60.,abs(fract(s)-.5))*gate;
 vec3 c=mix(vec3(.047,.0155,.0044),vec3(.076,.0270,.0075),smoothstep(.25,.75,slow));c=mix(c,vec3(.116,.048,.0140),ray*.45);c*=(1.-.80*pores*(1.-.5*ray))*(1.+.55*grain)*mix(.84,1.12,h11(o*13.+own*77.));
 return Made(c,vec3(.042),mix(.40,.30,ray)+.12*pores*fine,1.,vec2(vn(q*vec2(9.,21.)+3.)-.5,vn(q*vec2(9.,21.)+27.)-.5)*.022+vec2(0,(fract(y)-.5)*pores*fine*.5),vec3(0));}
// A Tudor rose, one unit from its middle to its rim: how high the carving stands.
float petals(vec2 p){float r=length(p),k=1.2566371,a=atan(p.x,p.y),f=a-k*floor(a/k+.5),b=k*.5-abs(f);vec2 q=r*vec2(abs(sin(f)),cos(f)),l=r*vec2(sin(b),cos(b));
 float lobe=length(q-vec2(.170,.725))-.198,stalk=max(q.x-.40*q.y,max(q.y-.72,.36-r)),d=min(lobe,stalk),eye=length(q-vec2(.165,.745))-.098;
 float h=.10*smoothstep(.015,-.045,d)-.045*smoothstep(-.03,-.14,d)-.10*smoothstep(.025,-.025,eye),leaf=max(l.x-.015-.105*smoothstep(.36,.82,l.y)*smoothstep(1.06,.88,l.y),max(.37-l.y,l.y-.95));
 h=max(h,.085*smoothstep(.012,-.035,leaf)-.03*smoothstep(.02,.0,l.x)*step(leaf,0.));if(r<.33)h=.135*sqrt(max(0.,1.-r*r*8.))+.03*smoothstep(.27,.30,r)-.035*smoothstep(.035,.0,abs(abs(p.x+p.y)-.12))*step(r,.24)-.035*smoothstep(.035,.0,abs(abs(p.x-p.y)-.12))*step(r,.24);
 return h+.10*smoothstep(.965,1.,r);}
// Linenfold: cloth hung in upright folds, its ends cut to a cusped point. In meters from the middle of the panel.
float linen(vec2 p,out float cut){float u=abs(p.x)/${g(FOLD.wide)},end=${g(FOLD.tall)}-abs(p.y),v=min(u/.86,1.),frame=min(end,(1.-u)*${g(FOLD.wide)});
 float cloth=.0095*exp(-u*u*170.)+.0070*exp(-(u-.40)*(u-.40)*70.)+.0055*exp(-(u-.70)*(u-.70)*150.)-.002*exp(-(u-.17)*(u-.17)*200.),
  hem=.013+.047*pow(1.-v,1.7)+.010*exp(-(v-.34)*(v-.34)*90.)+.006*exp(-(v-.72)*(v-.72)*160.);
 float h=mix(-.0050,cloth,smoothstep(-.0008,.0010,end-hem));cut=smoothstep(.0050,.0004,hem-end)*step(end,hem+.0006)*smoothstep(.004,.012,frame);return max(h,mix(.0080,-.0060,smoothstep(.0,.0105,frame))+.0015*sin(clamp(frame/.0105,0.,1.)*9.));}
// How much of a pixel, px across, lies on a line w wide whose middle is x away.
float line(float x,float w,float px){px=max(px,1e-5);return max(0.,min(x+px*.5,w*.5)-max(x-px*.5,-w*.5))/px;}
Made made(int stuff,float own,vec2 q,vec2 foot){float px=max(foot.x,foot.y);
 if(stuff==${STUFF.oak})return oak(q,own,px);
 if(stuff==${STUFF.linen}){Made m=oak(q.yx,.21,px);float e=max(.0005,px*.5),cut,skip,h=linen(q,cut);m.lift=m.lift.yx+vec2(linen(q+vec2(e,0),skip)-h,linen(q+vec2(0,e),skip)-h)/e;m.dim=clamp(.74+h*36.,.45,1.)*(1.-.88*cut);m.alb*=1.-.6*cut;return m;}
 if(stuff==${STUFF.rose}){float u=px/.0212,e=max(.02,u*.5),h=petals(q);Made m=Made(mix(vec3(.006,.0026,.0013),vec3(.050,.019,.0060),smoothstep(.02,.12,h)*mix(1.,.30,smoothstep(.45,.70,length(q)))),vec3(.045),.33,clamp(.12+h*9.,.08,1.),vec2(petals(q+vec2(e,0))-h,petals(q+vec2(0,e))-h)/e*.8,vec3(0));return m;}
 if(stuff==${STUFF.hide}){ // dark green leather, a little rubbed, with a border tooled in gold
  vec2 far=vec2(${g(DESK.long - 0.074)},${g(DESK.deep - 0.074)})-abs(q),way=far.x<far.y?foot:foot.yx;float d=min(far.x,far.y),k=(far.x<far.y?q.y:q.x)/.0105,f=abs(fract(k)-.5)*2.,fine=smoothstep(.0020,.0005,px),grain=vn(q*820.)*.6+vn(q*1700.)*.4;
  float lines=line(d-.0100,.0011,way.x)+line(d-.0212,.0011,way.x),wave=.0156+.0032*sin(k*3.14159),seen=smoothstep(.0110,.0035,way.y),
   leaf=mix(line(d-.0156,.0070,way.x)*.24,max(line(d-wave,.0010,way.x),smoothstep(.0012+px,.0004,length(vec2((f-.5)*.0052,d-(.0156+(mod(floor(k),2.)*2.-1.)*-.0022))))*min(1.,.0016/px)),seen);
  float gold=max(lines,leaf*.85)*(.55+.45*vn(q*260.)),rub=smoothstep(.50,.80,fbm(q*vec2(5.,9.)+2.)),cut=abs(abs(q.x)-.246);
  Made m=Made(mix(vec3(.0075,.0150,.0092),vec3(.019,.031,.020),rub*.5)*mix(.80,1.15,grain),vec3(.0095,.0150,.0110),mix(.66,.58,rub),1.,(vec2(vn(q*820.+vec2(.6,0)),vn(q*820.+vec2(0,.6)))-grain)*.55*fine,vec3(0));
  m.alb*=1.-.6*line(cut,.0012,foot.x)*step(.0230,d);m.f0=mix(m.f0,vec3(.72,.48,.17),gold);m.alb*=1.-gold;m.rough=mix(m.rough,.38,gold);m.dim=mix(.45,1.,smoothstep(0.,.003,d));return m;}
 if(stuff==${STUFF.brass}){float worn=step(.5,own),spot=fbm(q*vec2(420.)+own*9.);vec3 f=mix(vec3(.215,.165,.070)*mix(.5,1.15,spot),vec3(.66,.47,.205),worn);return Made(f*.10,f,mix(.42,.24,worn),1.,vec2(0),vec3(0));}
 if(stuff==${STUFF.bronze}){float gilt=smoothstep(.1,.3,own),spot=fbm(q*vec2(90.,210.)+own*5.);vec3 f=mix(vec3(.37,.215,.090),vec3(.70,.47,.185),gilt)*mix(.62,1.15,spot);return Made(f*.12,f,mix(.36,.33,gilt)+.10*(spot-.5),1.,vec2(vn(q*900.)-.5,vn(q*900.+7.)-.5)*.10,vec3(0));}
 // Pleated glass, amber, lit from inside. The narrow bands and the cap are gathered in deeper folds.
 float deep=step(.5,own),w=mix(430.,300.,deep),lean=(vn(vec2(q.x*30.,q.y*9.))-.5)*mix(.010,.035,deep),x=(q.x+lean)*w,e=.35,fold=vn(vec2(x,q.y*mix(7.,60.,deep)))*.7+vn(vec2(x*2.3+7.,q.y*11.))*.3,next=vn(vec2(x+e,q.y*mix(7.,60.,deep)))*.7+vn(vec2((x+e)*2.3+7.,q.y*11.))*.3;
 fold=mix(fold,.5,smoothstep(.0006,.0030,px));next=mix(next,.5,smoothstep(.0006,.0030,px));
 vec3 thin=vec3(.96,.43,.085),thick=vec3(.60,.135,.010);return Made(vec3(.10,.052,.016),vec3(.05),.22,1.,vec2((next-fold)*2.6*mix(1.,1.5,deep),0),mix(thick,thin,smoothstep(.18,.80,fold))*mix(.55,1.35,fold)*mix(1.,.72,deep));}
`;
