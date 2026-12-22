// A small guest carved from pale stone, standing on the ledge among the candles: a round, fleecy creature in a hood,
// with a smooth face, two dots for eyes and mittens for hands. Nothing on the page mentions it.

const SPOT = { z: 1.71, turn: -0.06 };       // how far out from the window it stands, and how far it turns toward the middle of the hall
const BACK = [[0.052, 0.002], [0.053, 0.060], [0.070, 0.099], [0.110, 0.122], [0.160, 0.126], [0.215, 0.119], [0.268, 0.106], [0.308, 0.100], [0.350, 0.107], [0.400, 0.111], [0.446, 0.101], [0.480, 0.076], [0.498, 0.042], [0.503, 0.002]];      // height and half its width, from the seat to the crown
const DEEP = 0.86;                           // it is a little flatter from front to back

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** A smooth line through all the points, for t in 0..1. */
function through(points, t) {
    const s = t * (points.length - 1), i = Math.min(points.length - 2, Math.floor(s)), f = s - i, p = (k) => points[Math.max(0, Math.min(points.length - 1, i + k))];
    const [a, b, c, d] = [p(-1), p(0), p(1), p(2)];
    return b.map((v, k) => v + 0.5 * f * (c[k] - a[k] + f * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + f * (3 * (v - c[k]) + d[k] - a[k]))));
}

/** Carves it with the hall's own `sheet`. The numbers are those of its three surfaces: fleece, face, and the dark beads of its eyes. */
export function carveMuse(H, sheet, { fleece, face, bead }) {
    const put = ([x, y, z]) => [x * Math.cos(SPOT.turn) + z * Math.sin(SPOT.turn) + H.muse, y + H.ledge, z * Math.cos(SPOT.turn) - x * Math.sin(SPOT.turn) + SPOT.z, x + z, y];
    const ball = ([x, y, z], [a, b, c], stone, n) => sheet(n * 2, n, (i, j) => {
        const u = i * 2 * Math.PI, v = 0.01 + j * (Math.PI - 0.02);
        return put([x + a * Math.sin(v) * Math.cos(u), y - b * Math.cos(v), z + c * Math.sin(v) * Math.sin(u)]);
    }, stone, true);
    /** A round limb from a to b, as thick as r at one end and q at the other. */
    const limb = (a, b, r, q) => {
        const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), [x, y] = [d[0] / l, d[1] / l];
        sheet(16, 18, (i, j) => {
            const u = i * 2 * Math.PI, v = 0.01 + j * (Math.PI - 0.02), along = -Math.cos(v), k = r + (q - r) * j, w = k * Math.sin(v), m = mix(a, b, (along + 1) / 2);
            return put([m[0] + x * along * k - y * w * Math.cos(u), m[1] + y * along * k + x * w * Math.cos(u), m[2] + w * Math.sin(u)]);
        }, fleece);
    };
    /** A bent rod: `line` gives its middle for t in 0..1. */
    const rod = (line, r, steps, stone) => sheet(8, steps, (i, t) => {
        const p = line(t), g = line(t + 1e-3).map((v, k) => v - line(t - 1e-3)[k]), l = Math.hypot(g[0], g[1]), a = i * 2 * Math.PI;
        return put([p[0] - g[1] / l * r * Math.cos(a), p[1] + g[0] / l * r * Math.cos(a), p[2] + r * Math.sin(a)]);
    }, stone);

    sheet(32, 44, (i, j) => { const [y, r] = through(BACK, j), a = i * 2 * Math.PI; return put([r * Math.cos(a), y, r * DEEP * Math.sin(a)]); }, fleece, true);
    for (const s of [-1, 1]) {
        limb([s * 0.056, 0.110, 0], [s * 0.060, 0.044, 0.004], 0.050, 0.045);
        limb([s * 0.090, 0.270, 0.004], [s * 0.157, 0.142, 0.020], 0.030, 0.038);
    }
    // The hood's hem runs round the face, on the curve of the head.
    const brow = (a) => { const x = 0.080 * Math.cos(a), y = 0.060 * Math.sin(a); return [x, 0.398 + y, 0.111 * DEEP * Math.sqrt(1 - (x / 0.114) ** 2 - (y / 0.110) ** 2)]; };
    rod((t) => brow(t * 2 * Math.PI), 0.009, 40, fleece);
    ball([0, 0.398, 0.050], [0.078, 0.058, 0.052], face, 20);
    const skin = (x, y) => [x, 0.398 + y, 0.050 + 0.052 * Math.sqrt(1 - (x / 0.078) ** 2 - (y / 0.058) ** 2)];
    for (const s of [-1, 1]) ball(skin(s * 0.038, 0.006), [0.0100, 0.0110, 0.005], bead, 10);
    rod((t) => skin(-0.015 + 0.030 * t, -0.008 - 0.010 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)))), 0.0029, 10, bead);
}
