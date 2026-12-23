// Works out the raw sounds away from the page. Each is a list of sides: one, or a left and a right.
import { random } from "./network.js?v=17";

const TAU = Math.PI * 2;
const noise = (seed) => { const next = random(seed); return () => next() * 2 - 1; };

/** What a stone nave answers to a clap: noise in seven bands, the low ones slowest to die. */
function echo(rate, size) {
    const length = Math.floor(5.5 * size * rate);
    const pull = [177, 354, 707, 1414, 2828, 5657].map((f) => 1 - Math.exp(-TAU * f / rate));
    const keep = [6.6, 6.2, 5.4, 4.6, 3.3, 1.9, 0.9].map((seconds) => 10 ** (-3 / (seconds * size * rate)));
    // Any echo favors some notes; of 1,600 seeds, these carry the six voices most evenly.
    return [1129, 1130].map((seed, ear) => {
        const next = noise(seed), y = new Float32Array(length), s = new Float64Array(18), level = [1.5, 1.25, 1, 0.8, 0.55, 0.35, 0.2];
        for (let i = 0; i < length; i++) {
            let x = next(), sum = 0;
            for (let b = 5; b >= 0; b--) { // peel the bands off from the top
                let low = x;
                for (let j = b * 3; j < b * 3 + 3; j++) low = s[j] += pull[b] * (low - s[j]);
                sum += (x - low) * level[b + 1];
                x = low;
            }
            sum += x * level[0];
            for (let b = 0; b < 7; b++) level[b] *= keep[b];
            y[i] = sum * Math.max(0, Math.min(1, i / rate / 0.08 - 0.35, (length - i) / rate / 0.4));
        }
        // Plain reflections off walls and vault: milliseconds late, how loud.
        [[13, 0.28], [42, 0.18], [96, 0.155], [49, 0.137], [104, 0.12], [134, 0.09]].forEach(([late, loud], q) => {
            const at = Math.floor((late + ear * 0.7) / 1000 * rate);
            for (let i = 0; i < 43; i++) y[at + i] += loud * ((q + ear) % 2 ? 1 : 0.55) * (next() + 1) * (1 - i / 43);
        });
        return y;
    });
}

/** Eleven seconds of still air, its end blended into its start so it can loop. */
const room = (rate) => [31, 32].map((seed) => {
    const next = noise(seed), length = 11 * rate, y = new Float32Array(length + rate);
    for (let i = 0, a = 0, b = 0; i < y.length; i++) {
        const x = next();
        a += 0.011 * (x - a);
        b += 0.011 * (a - b);
        y[i] = b * 9 + x * 0.004;
    }
    for (let i = 0; i < rate; i++) y[i] = y[i] * Math.sqrt(i / rate) + y[length + i] * Math.sqrt(1 - i / rate);
    return y.slice(0, length);
});

/** Thirteen seconds of candles: tiny snaps in flurries, mostly faint. */
function candles(rate) {
    const next = random(77), y = new Float32Array(13 * rate);
    for (let t = 0; ;) {
        t -= Math.log(1 - next()) / 5 * (next() > 0.7 ? 0.15 : 1.35);
        if (t > 12.95) return [y];
        const w = Math.PI * (1500 + 7000 * next() ** 2) / rate, last = (0.0008 + 0.007 * next() ** 3) * rate, loud = 0.04 + 0.5 * next() ** 5;
        for (let i = 0, at = Math.floor(t * rate), band = 0, low = 0; i < last * 6; i++) {
            low += w * band;
            band += w * ((next() * 2 - 1) * Math.exp(-i / last) - low - band * 0.9);
            y[at + i] += loud * band;
        }
    }
}

/** Four panes struck in turn, 1.8 s each, ringing on D. Tones in close pairs shimmer. */
function glass(rate) {
    const next = noise(97), length = 1.8 * rate, chip = 0.003 * rate, y = new Float32Array(4 * length);
    for (let from = 0; from < y.length; from += length) {
        for (const [ratio, loud, seconds] of [[1, 1, 1.57], [1.857, 0.45, 0.52], [3.25, 0.7, 0.78], [4.946, 0.4, 0.39]]) for (const split of [0.9989, 1.0011]) {
            const turn = TAU * 1174.66 * ratio * (split + next() * 0.006) / rate, keep = 10 ** (-3 / (seconds * (1 + next() * 0.2) * rate));
            for (let i = 0, at = next() * 3, level = loud * 0.16; i < length; i++, at += turn, level *= keep) y[from + i] += level * Math.sin(at);
        }
        for (let i = 0; i < chip; i++) y[from + i] = y[from + i] * i / chip + next() * 0.4 * (1 - i / chip) ** 2;
    }
    return [y];
}

self.onmessage = ({ data: { rate, phone } }) => {
    const sounds = { echo: echo(rate, phone ? 0.58 : 1), room: room(rate), candles: candles(rate), glass: glass(rate) };
    self.postMessage(sounds, Object.values(sounds).flat().map((side) => side.buffer));
};
