// Trains one network away from the page, sending back what the glass looks like as it goes.
import { design } from "./design.js?v=21";
import { create, waves } from "./network.js?v=21";

// Looks are sent every few rounds. The number of rounds is the same for every window: about 94 in 100 have all ten sums right by then,
// and with more practice it falls again.
const EVERY = 8, ROUNDS = 440;

/** Thirteen numbers per neuron: its six waves (cos, then sin) and how strongly it takes part. */
function shapes(net) {
    const out = new Float32Array(net.m * 13);
    waves(net).forEach((o, i) => {
        out.set(o.cos, i * 13);
        out.set(o.sin, i * 13 + 6);
        out[i * 13 + 12] = o.strength;
    });
    return out;
}

/** One of the sums it never practices, to follow from its first guess to its last: across the year's end, if there is one. */
function example(unseen) {
    const [months, start] = unseen.filter(([a, b]) => a > 0 && a < b).sort(([a, b], [c, d]) => (c + d > 12) - (a + b > 12) || Math.abs(a - 3) - Math.abs(c - 3))[0];
    return [start, months];
}

self.onmessage = ({ data: { seed } }) => {
    const net = create(seed), { unseen, practiced } = net, sum = example(unseen);
    for (let step = 0; step <= ROUNDS; step++) {
        if (step) net.step();
        if (step % EVERY) continue;
        const now = shapes(net);
        self.postMessage({ step, practiced: net.right(practiced), unseen: net.right(unseen), sum, guess: net.ask(...sum), shapes: now }, [now.buffer]);
    }
    const { panes, slabs } = design(net, seed);
    self.postMessage({ done: true, step: ROUNDS, panes, slabs, weights: net.weights, unseen, practiced, sum }, [slabs.buffer]);
};
