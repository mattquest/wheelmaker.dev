// Turns a trained network into a wheel window. Radius 1 is the edge of the glass; angles run clockwise from the top.
// The window has the network's own anatomy: the sum goes in at the hub, each pane in the rings is one neuron,
// and the twelve half-rounds on the rim are its twelve answers.
import { MONTHS, random, waves } from "./network.js?v=12";

const TAU = Math.PI * 2, STEP = TAU / MONTHS, HALF = STEP / 2, BAR = 0.026;
export const KIND = { foil: 0, lancet: 1, almond: 2, month: 3, bead: 4 };

// [downward months, upward months, behind them] for each part of the window; the lattice takes the second.
// Blue and ruby carry every window, as they do at Chartres and Paris. The rest are accents.
const COLORS = {
    petal: ["blue ruby blue", "blue azure ruby", "ruby azure blue", "gold ruby blue", "green azure ruby", "murrey ruby blue", "murrey azure blue", "white azure blue"],
    round: ["blue ruby blue", "blue gold ruby", "blue ruby gold", "ruby azure blue", "ruby gold blue", "green ruby blue", "murrey azure ruby"],
    small: ["blue ruby gold", "blue gold ruby", "ruby blue blue", "ruby gold blue", "green ruby blue", "green azure gold", "murrey azure gold"],
    hub: ["ruby blue blue", "blue ruby ruby", "blue gold ruby", "green ruby blue", "murrey gold ruby", "gold ruby blue"],
    month: ["blue ruby blue", "ruby blue murrey", "blue gold ruby", "green ruby blue", "ruby azure blue", "murrey blue ruby"],
    bead: ["blue gold blue", "ruby gold ruby", "green gold green", "murrey gold murrey", "gold blue gold", "azure ruby azure"],
};

// Where the three rings of neurons sit. Each has room for twelve; `half` places them between the months.
const LAYOUTS = [
    { petal: { r: 0.386, L: 0.163, half: true }, round: { r: 0.636, R: 0.142 }, small: { r: 0.806, R: 0.087, half: true }, pip: { r: 0.460, R: 0.0185 } },
    { petal: { r: 0.470, L: 0.246, half: true }, round: { r: 0.760, R: 0.106, half: true }, small: { r: 0.644, R: 0.079 }, pip: { r: 0.760, R: 0.0195 } },
    { petal: { r: 0.397, L: 0.174, half: true }, round: { r: 0.700, R: 0.147, half: true }, small: { r: 0.543, R: 0.062 }, pip: { r: 0.688, R: 0.030 } },
    { petal: { r: 0.476, L: 0.130, half: true }, round: { r: 0.760, R: 0.106, half: true }, small: { r: 0.648, R: 0.079 }, pip: { r: 0.270, R: 0.048 } },
];

// Ways to fill twelve seats so the ring still repeats evenly.
const PATTERNS = (() => {
    const F = [1, 2, 3, 4, 5, 6], out = F.map((a) => [a]);
    for (const a of F) for (const b of F) {
        if (a < b) out.push([a, b]);
        if (a !== b) out.push([a, a, b], [a, a, a, b]);
        for (const c of F) if (b < c && a !== b && a !== c) out.push([a, b, a, c]);
    }
    return out;
})();
const EVEN = { 1: 3, 2: 2.3, 3: 1.1, 4: 1.3 };
// How well a pane with this many lobes suits each ring: tall petals, large rounds, small rounds.
const SUITS = [[0, 1, 1.1, 0.2, 0, 0, 0], [0, -0.5, 0, 0.8, 1, 1, 1], [0, 0.2, 0.1, 1, 1, 0.5, 0.2]];

function choose(have, next) {
    let best = null;
    const tie = PATTERNS.map(() => next() * 0.9);
    const needs = PATTERNS.map((p) => p.reduce((n, k) => (n[k] += MONTHS / p.length, n), [0, 0, 0, 0, 0, 0, 0]));
    const fits = (left, need) => need.every((n, k) => n <= left[k]);
    const worth = (r, i) => EVEN[PATTERNS[i].length] + tie[i] + PATTERNS[i].reduce((s, k) => s + SUITS[r][k], 0) / PATTERNS[i].length * 2;
    PATTERNS.forEach((_, x) => {
        if (!fits(have, needs[x])) return;
        const one = have.map((n, k) => n - needs[x][k]);
        PATTERNS.forEach((_, y) => {
            if (!fits(one, needs[y])) return;
            const two = one.map((n, k) => n - needs[y][k]);
            PATTERNS.forEach((_, z) => {
                if (!fits(two, needs[z])) return;
                const kinds = new Set([...PATTERNS[x], ...PATTERNS[y], ...PATTERNS[z]]).size;
                const score = worth(0, x) + worth(1, y) + worth(2, z) + kinds * 0.35;
                if (!best || score > best.score) best = { score, rings: [PATTERNS[x], PATTERNS[y], PATTERNS[z]] };
            });
        });
    });
    return best?.rings;
}

/** Where the lobes of a neuron point, against a seat at `angle`. A neuron's sign means nothing, so it has 2k ways to sit. */
function lean(o, angle) {
    const turn = Math.PI / o.k, off = o.phase / o.k - angle, n = Math.round(off / turn);
    return { tilt: off - turn * n, flip: n % 2 ? -1 : 1 };
}

/** Seats each family in its places so that every pane lies as near as it can to the months it answers to. */
function seat(crew, angles) {
    const at = crew.map((_, i) => i), cost = (i, j) => lean(crew[i], angles[j]).tilt ** 2;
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

export function design(net, seed) {
    const next = random(seed ^ 0x5EED), all = waves(net).sort((a, b) => b.strength - a.strength);
    const any = (list) => list[Math.floor(next() * list.length)], layout = any(LAYOUTS), panes = [];
    /** Colors for one part, never led by one of those in `not`. */
    const dye = (part, ...not) => any(COLORS[part].filter((c) => !not.includes(c.split(" ")[0]))).split(" ");
    const petal = dye("petal"), second = dye("petal", petal[0]), round = dye("round", petal[0]), small = dye("small", round[0]), hub = dye("hub", petal[0]), month = dye("month", round[0]);
    const scheme = {
        hub, month, petal: [petal, second], round: [round, dye("round", petal[0], round[0])], small: [small, dye("small", round[0], small[0])],
        input: dye("bead", hub[0]), pip: dye("bead", petal[0], layout.pip.R > 0.04 && "green"),          // large green ones would throw neon on the floor
        bead: dye("bead", month[1]),
    };
    // The strongest neurons get the panes. If they cannot fill the rings evenly, weaker ones are let in until they can.
    let live, hubK, rings;
    for (let floor = 0.06; !rings; floor /= 2) {
        live = all.filter((o, i) => i < 37 || o.strength > all[0].strength * floor);
        const have = [0, 0, 0, 0, 0, 0, 0];
        for (const o of live) have[o.k]++;
        hubK = [6, 5, 4, 3, 2, 1].find((k) => have[k] > 0);
        have[hubK]--;
        rings = choose(have, next);
    }
    const pool = {};
    for (const o of live) (pool[o.k] ??= []).push(o);

    const add = (p) => panes.push({ part: "fill", month: -1, neuron: null, k: 0, R: 0, L: 0, style: 0, tilt: 0, flip: 1, ...p });
    const put = (r, angle) => ({ x: r * Math.sin(angle), y: r * Math.cos(angle), angle });

    const middle = pool[hubK].shift();
    add({ part: "hub", kind: KIND.foil, k: Math.max(3, hubK), neuron: middle, ...lean(middle, 0), x: 0, y: 0, angle: 0, R: 0.128, dyes: scheme.hub });
    for (let n = 0; n < MONTHS; n++) add({ part: "input", month: n, kind: KIND.bead, ...put(0.1665, n * STEP), R: 0.0285, dyes: scheme.input });

    ["petal", "round", "small"].forEach((part, r) => {
        const { r: far, R, L, half } = layout[part], pattern = rings[r], kinds = [...new Set(pattern)], dyes = scheme[part];
        const angles = Array.from({ length: MONTHS }, (_, j) => j * STEP + (half ? HALF : 0));
        for (const k of kinds) {
            const seats = angles.filter((_, j) => pattern[j % pattern.length] === k), crew = pool[k].splice(0, seats.length), at = seat(crew, seats);
            crew.forEach((o, i) => {
                const angle = seats[at[i]], base = { part, neuron: o, k, ...lean(o, angle), dyes: dyes[kinds.indexOf(k) % dyes.length], style: half ? 1 : 0 };
                // Petals run between two spokes, so their width follows from where their heads sit.
                if (part === "petal") add({ ...base, kind: KIND.lancet, ...put(far, angle), R: far * Math.sin(HALF) - BAR / 2, L });
                else if (k === 2) add({ ...base, kind: KIND.almond, ...put(far, angle), R: R * 0.62, L: R });
                else if (k === 1) add({ ...base, kind: KIND.lancet, ...put(far, angle), R: R * 0.66, L: R * 0.74 });
                else add({ ...base, kind: KIND.foil, ...put(far, angle), R });
            });
        }
    });
    for (let n = 0; n < MONTHS; n++) {
        add({ part: "month", month: n, kind: KIND.month, ...put(1, n * STEP), R: 0.203, dyes: scheme.month });
        add({ kind: KIND.bead, ...put(0.944, n * STEP + HALF), R: 0.037, dyes: scheme.bead });
        add({ kind: KIND.bead, ...put(layout.pip.r, n * STEP), R: layout.pip.R, dyes: scheme.pip });
    }
    panes.forEach((p) => { p.seed = Math.floor(next() * 1000); });
    return panes;
}
