// Turns a trained network into a wheel of slab glass. Radius 1 is the outside of the wheel; angles run clockwise from the top.
// The wheel has the network's own anatomy. The sum goes in at the small fields round the hub, every field in the three rings
// beyond them is one neuron, and the twelve fields along the rim are its twelve answers.
import { MONTHS, random, waves } from "./network.js?v=22";

const TAU = Math.PI * 2, STEP = TAU / MONTHS, NEURONS = 37;
/** The rings from the hub out: where each ends, how many rays of glass one of its fields has, and how long a slab in it is. */
export const RINGS = [
    { part: "hub", to: 0.085, rays: 1, long: 0.045 },
    { part: "input", to: 0.190, rays: 3, long: 0.055 },
    { part: "near", to: 0.360, rays: 6, long: 0.085 },
    { part: "mid", to: 0.600, rays: 12, long: 0.115 },
    { part: "far", to: 0.850, rays: 12, long: 0.120 },
    { part: "month", to: 0.945, rays: 12, long: 0.075 },
];
/** How many fields there are: the hub, and twelve to every other ring. */
export const FIELDS = 1 + MONTHS * (RINGS.length - 1);
/** Numbers to a slab: its four corners, then color and thickness, and what is its own: chance, brightness, how far it keeps from its neighbors and how much of its corners is knocked off. */
export const SLAB = 16;

// The sheets of color a workshop keeps on its shelf, from the fire at the hub to the night at the rim. Every slab is one of them, so neighbors differ as real glass does.
const SHELF = [
    [0.00, 1.000, 0.900, 0.620], [0.09, 1.000, 0.800, 0.360], [0.17, 1.000, 0.660, 0.160], [0.25, 0.980, 0.480, 0.045], [0.33, 0.950, 0.290, 0.018], [0.41, 0.860, 0.115, 0.012], [0.48, 0.660, 0.022, 0.010],
    [0.55, 0.400, 0.007, 0.014], [0.62, 0.230, 0.004, 0.012], [0.68, 0.022, 0.020, 0.320], [0.75, 0.018, 0.050, 0.500], [0.83, 0.012, 0.100, 0.620], [0.91, 0.008, 0.045, 0.420], [1.00, 0.006, 0.020, 0.250],
];
const sheet = (x) => SHELF.reduce((best, s) => (Math.abs(s[0] - x) < Math.abs(best[0] - x) ? s : best)).slice(1);
// Now and then a glazier reaches for something else: how far out, how often, and what.
const ODD = [[0.64, 1, 0.020, [0.98, 0.52, 0.055], 0.85], [0.60, 1, 0.065, [0.055, 0.34, 0.80], 0.9], [0.60, 1, 0.025, [0.008, 0.28, 0.36], 0.85], [0.20, 0.58, 0.045, [1, 0.74, 0.26], 0.9]];

/** How far a neuron's crests lie from the middle of a seat at `angle`. A neuron's sign means nothing, so it has 2k ways to sit. */
function lean(o, angle) {
    const turn = Math.PI / o.k, off = o.phase / o.k - angle, n = Math.round(off / turn);
    return { tilt: off - turn * n, flip: n % 2 ? -1 : 1 };
}
/** Seats twelve neurons so that every one lies as near as it can to the months it answers to. */
function seat(crew) {
    const at = crew.map((_, i) => i), cost = (i, j) => lean(crew[i], j * STEP).tilt ** 2;
    for (let pass = 0, moved = true; moved && pass < 30; pass++) {
        moved = false;
        for (let x = 0; x < crew.length; x++) for (let y = x + 1; y < crew.length; y++) {
            if (cost(x, at[y]) + cost(y, at[x]) < cost(x, at[x]) + cost(y, at[y]) - 1e-9) {
                [at[x], at[y]] = [at[y], at[x]];
                moved = true;
            }
        }
    }
    return at;
}

/** The fields of the window, the hub first and then twelve to a ring, and the slabs that fill them. */
export function design(net, seed) {
    const next = random(seed ^ 0x5EED), between = (a, b) => a + (b - a) * next();
    const bell = () => { let sum = -6; for (let i = 0; i < 12; i++) sum += next(); return sum; };
    // The strongest neurons are kept. The slower a neuron's wave, the nearer to the hub it sits.
    const kept = waves(net).sort((a, b) => b.strength - a.strength).slice(0, NEURONS), middle = kept.shift(), crews = kept.sort((a, b) => a.k - b.k);
    const panes = [{ part: "hub", month: -1, neuron: middle, k: middle.k, angle: 0, ...lean(middle, 0), from: 0, to: RINGS[0].to }];
    RINGS.slice(1).forEach(({ part, to }, r) => {
        const crew = part === "input" || part === "month" ? null : crews.splice(0, MONTHS), seats = crew && seat(crew);
        for (let n = 0; n < MONTHS; n++) {
            const neuron = crew ? crew[seats.indexOf(n)] : null;
            panes.push({ part, month: crew ? -1 : n, neuron, k: neuron?.k ?? 0, angle: n * STEP, ...(neuron ? lean(neuron, n * STEP) : { tilt: 0, flip: 1 }), from: RINGS[r].to, to });
        }
    });

    let light;                       // what the slabs of the field being filled let through, added up
    const out = [], fire = between(0.90, 1.12), rays = Array.from({ length: 144 }, bell);        // how far the fire reaches in this window, and how much further along each ray
    /** One slab between two rays, from `a` to `b` out from the hub. `hot` pushes it down the shelf, toward the fire. */
    function slab([a0, b0], [a1, b1], left, right, hot, lit = 1) {
        const m = (a0 + b0 + a1 + b1) / 4, at = (r, side) => { const t = side(r); return [r * Math.sin(t), r * Math.cos(t)]; }, ray = rays[Math.floor((left(m) + right(m)) / 2 / TAU * 144 + 288) % 144];
        let dye = sheet(Math.max(0, m * 0.98 / fire - 0.045 * Math.max(0, 1 - Math.abs(m - 0.35) / 0.35) + (0.060 * ray - hot) * Math.min(1, m / 0.25) + 0.030 * bell()));
        let tone = Math.min(2.3, Math.max(0.45, Math.exp(0.10 - 1.3 * Math.abs(hot) + 0.36 * bell())));
        if (dye[0] > 0.15 && dye[1] < 0.02) tone = Math.max(tone, 0.82);                            // thin ruby turns pink
        const chance = next();
        let odds = 0;
        for (const [from, to, share, other, thick] of ODD) if (m > from && m < to) { if (chance >= odds && chance < odds + share) [dye, tone] = [other, thick]; odds += share; }
        dye.forEach((v, i) => (light[i] += v ** tone));
        out.push(...at(a0, left), ...at(b0, left), ...at(b1, right), ...at(a1, right), ...dye, tone, next() * 1000, lit * (m < 0.2 ? 1.2 : 1), 0.0065 + 0.0075 * next() + 0.006 * m, 0.006 + 0.012 * next());
    }
    /** Fills a field, and notes where its middle is and what color it makes all in all. */
    function fill(pane, cut) {
        const from = out.length, middle = pane.part === "hub" ? 0 : (pane.from + pane.to) / 2;
        light = [0, 0, 0];
        cut(pane);
        Object.assign(pane, { x: middle * Math.sin(pane.angle), y: middle * Math.cos(pane.angle), color: light.map((v) => v / (out.length - from) * SLAB) });
    }
    // The hub: two rings of wedges, white-hot.
    fill(panes[0], () => { for (const [a, b, n, off] of [[0.004, 0.044, 6, 0], [0.044, 0.085, 10, 0.3]]) for (let i = 0; i < n; i++) { const l = (i + off) / n * TAU, r = (i + 1 + off) / n * TAU; slab([a, b], [a, b], () => l, () => r, 0, 1.5); } });
    panes.slice(1).forEach((field, i) => fill(field, (pane) => {
        const { rays: many, long } = RINGS[1 + Math.floor(i / MONTHS)], { from, to, neuron, flip } = pane, wide = STEP / many;
        const own = neuron && Array.from({ length: MONTHS }, (_, n) => net.W[neuron.i * MONTHS + n]), mean = own && own.reduce((a, b) => a + b) / MONTHS, most = own && Math.max(...own.map((v) => Math.abs(v - mean)));
        /** How this neuron reacts to a month, -1 to 1, counted from the one it sits at. */
        const reacts = (n) => (own ? flip * (own[(i + n + MONTHS) % MONTHS] - mean) / most : 0);
        const edges = Array.from({ length: many + 1 }, (_, j) => {
            const at = pane.angle - STEP / 2 + j * wide, [a, b] = j % many ? [0.16 * wide * bell(), 0.16 * wide * bell()] : [0, 0];
            return (r) => at + a + (b - a) * (r - from) / (to - from);
        });
        for (let j = 0; j < many; j++) {
            const cuts = [];
            if (many === 6) cuts.push(from, from + (to - from) * between(0.36, 0.56), to);            // two slabs to a ray: with six rays, one for every month
            else for (let r = from - long * between(0, 0.8); ;) { cuts.push(Math.min(to, Math.max(from, r))); if (r >= to) break; r += long * Math.min(2, Math.max(0.45, Math.exp(0.38 * bell()))); }
            const lean_ = cuts.map((r) => (r === from || r === to ? [0, 0] : [bell() * long * 0.06, bell() * long * 0.06]));
            for (let c = 0; c < cuts.length - 1; c++) if (cuts[c + 1] - cuts[c] > 0.008) slab([cuts[c] + lean_[c][0], cuts[c + 1] + lean_[c + 1][0]], [cuts[c] + lean_[c][1], cuts[c + 1] + lean_[c + 1][1]], edges[j], edges[j + 1], 0.085 * reacts(many === 6 ? j - 3 + 6 * c : j - 6));
        }
    }));
    return { panes, slabs: new Float32Array(out) };
}
