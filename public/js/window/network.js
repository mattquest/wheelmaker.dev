// A very small neural network that learns to add months: hidden = (W[a] + W[b])², answer = U · hidden.
// Months are numbered as usual, with December as 0, so November (11) plus three is February (2).
// Nothing here tells it that the year goes around. It sees 68 sums; ten more are kept back to test it.
export const MONTHS = 12;
const NEURONS = 384, KEPT_BACK = 10, RATE = 0.01, DECAY = 2, INIT = 0.3;

export const random = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Every sum once, split so the kept-back ten all have different answers and no month is in more than two. */
function split(next) {
    const pairs = [];
    for (let a = 0; a < MONTHS; a++) for (let b = a; b < MONTHS; b++) pairs.push([a, b]);
    while (true) {                           // some orders cannot give ten: shuffle again
        for (let i = pairs.length - 1; i > 0; i--) {
            const j = Math.floor(next() * (i + 1));
            [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
        }
        const unseen = [], practiced = [], answers = new Set(), uses = new Uint8Array(MONTHS);
        for (const [a, b] of pairs) {
            const y = (a + b) % MONTHS;
            if (unseen.length < KEPT_BACK && !answers.has(y) && uses[a] < 2 && uses[b] < 2) {
                unseen.push([a, b]);
                answers.add(y);
                uses[a]++;
                uses[b]++;
            } else practiced.push([a, b]);
        }
        if (unseen.length === KEPT_BACK) return { unseen, practiced };
    }
}

/** Wraps a flat set of weights (all of W, then all of U) so it can be asked sums. */
export function reader(weights) {
    const m = weights.length / MONTHS / 2, S = m * MONTHS;
    const net = {
        m, weights, W: weights.subarray(0, S), U: weights.subarray(S),
        drive: new Float32Array(m),          // how hard the last sum pushed each neuron, before squaring
        answers: new Float64Array(MONTHS),   // what it said for each month
        ask(a, b) {
            const { drive, answers } = net;
            answers.fill(0);
            for (let i = 0; i < m; i++) {
                const s = drive[i] = weights[i * MONTHS + a] + weights[i * MONTHS + b], h = s * s, u = S + i * MONTHS;
                for (let k = 0; k < MONTHS; k++) answers[k] += weights[u + k] * h;
            }
            let best = 0;
            for (let k = 1; k < MONTHS; k++) if (answers[k] > answers[best]) best = k;
            return best;
        },
        right: (sums) => sums.reduce((n, [a, b]) => n + (net.ask(a, b) === (a + b) % MONTHS), 0),
    };
    return net;
}

/** A network that knows nothing yet. Each step() shows it every practiced sum once. */
export function create(seed) {
    const next = random(seed), m = NEURONS, S = m * MONTHS, N = S * 2;
    // A bell curve made of twelve plain random numbers. Training uses only + - * / and square roots, which every
    // browser rounds the same way, so a seed gives the same window wherever its link is opened.
    const gauss = () => { let sum = -6; for (let i = 0; i < 12; i++) sum += next(); return sum; };
    const weights = Float32Array.from({ length: N }, () => gauss() * INIT);
    const g = new Float32Array(N), m1 = new Float32Array(N), m2 = new Float32Array(N), slope = new Float64Array(MONTHS);
    const { unseen, practiced } = split(next), net = reader(weights);
    let steps = 0, left1 = 1, left2 = 1;
    return Object.assign(net, {
        unseen, practiced,
        step() {
            g.fill(0);
            steps++;
            for (const [a, b] of practiced) {
                net.ask(a, b);
                const y = (a + b) % MONTHS;
                for (let k = 0; k < MONTHS; k++) slope[k] = 2 * (net.answers[k] - (k === y)) / practiced.length;
                for (let i = 0; i < m; i++) {
                    const s = net.drive[i], h = s * s, u = S + i * MONTHS;
                    let d = 0;
                    for (let k = 0; k < MONTHS; k++) {
                        d += slope[k] * weights[u + k];
                        g[u + k] += slope[k] * h;
                    }
                    g[i * MONTHS + a] += d * 2 * s;
                    g[i * MONTHS + b] += d * 2 * s;
                }
            }
            // AdamW: the constant pull toward zero is what makes it stop memorizing and find the circle.
            left1 *= 0.9;
            left2 *= 0.98;
            const c1 = 1 - left1, c2 = 1 - left2;
            for (let i = 0; i < N; i++) {
                const v = g[i];
                m1[i] = 0.9 * m1[i] + 0.1 * v;
                m2[i] = 0.98 * m2[i] + 0.02 * v * v;
                weights[i] -= RATE * (m1[i] / c1 / (Math.sqrt(m2[i] / c2) + 1e-8) + DECAY * weights[i]);
            }
            return steps;
        },
    });
}

/**
 * Each neuron's twelve numbers read as waves around the year. A wave that goes around k times has k crests,
 * and a pane of glass drawn from it has k lobes. Returns one entry per neuron:
 *   k and phase of its strongest wave, `pure` (its share of the total), cos/sin for all six, and its strength.
 */
export function waves({ m, W, U }) {
    const out = [];
    for (let i = 0; i < m; i++) {
        let mean = 0, reach = 0;
        for (let n = 0; n < MONTHS; n++) {
            mean += W[i * MONTHS + n] / MONTHS;
            reach += U[i * MONTHS + n] ** 2;
        }
        const cos = [], sin = [];
        let total = 0, k = 0, most = -1;
        for (let h = 1; h <= 6; h++) {
            let c = 0, s = 0;
            for (let n = 0; n < MONTHS; n++) {
                const w = W[i * MONTHS + n] - mean, a = 2 * Math.PI * h * n / MONTHS;
                c += w * Math.cos(a);
                s += w * Math.sin(a);
            }
            const f = h === 6 ? 1 / MONTHS : 2 / MONTHS, power = (c * c + s * s) * f * f * (h === 6 ? 1 : 0.5);
            cos.push(c * f);
            sin.push(s * f);
            total += power;
            if (power > most) { most = power; k = h; }
        }
        out.push({ i, k, phase: Math.atan2(sin[k - 1], cos[k - 1]), pure: most / (total || 1), cos, sin, strength: Math.sqrt(total * reach) });
    }
    return out;
}
