// Glitter in the air, and rings on the water. Every speck is thrown once, and the graphics card works out by itself where it has got to.
import { random } from "./network.js?v=21";

export const SPARK = 12, RINGS = 12;         // numbers per speck, and how many rings there can be at a time
const MOST = 4096;                           // specks at a time: after that, the oldest make room
const LASTS = 8;                             // seconds until a ring is lost among the other waves

export function createSparks(seed, water) {
    const data = new Float32Array(MOST * SPARK), next = random(seed ^ 0x61177E4), rings = [];
    let at = 0, until = 0, fresh = false;
    return {
        data, dice: next, now: 0,
        /** Throws a speck from a place at a speed, in meters and seconds, now or after a `wait`. */
        fling([x, y, z], [u, v, w], [r, g, b], size, life, wait = 0) {
            data.set([x, y, z, this.now + wait, u, v, w, life, r, g, b, size], at * SPARK);
            at = (at + 1) % MOST;
            until = Math.max(until, this.now + wait + life);
            fresh = true;
        },
        /** Something has gone through the surface of the water, or shaken it. The ring is as high as `size` and spreads by `speed` meters a second. In the end its strength is in the waves that run all over the hall. */
        ring(x, z, size, speed = 1.05) {
            water.stir(size);
            rings.push({ x, z, size, speed, since: this.now });
            if (rings.length > RINGS) rings.shift();
            until = Math.max(until, this.now + LASTS);
        },
        /** Whether any of it is still to be seen. */
        get flying() { return this.now < until; },
        /** The specks, if there are new ones since this was last asked. */
        get news() {
            const some = fresh ? data : null;
            fresh = false;
            return some;
        },
        /** For every ring where it began, how far it has come and how high it still is. */
        get rings() {
            const out = new Float32Array(RINGS * 4);
            rings.forEach(({ x, z, size, speed, since }, i) => { const age = this.now - since; out.set([x, z, 0.15 + speed * age, size * Math.exp(-0.5 * age / Math.sqrt(speed)) * Math.min(1, age / 0.12) * Math.max(0, 1 - age / LASTS)], i * 4); });
            return out;
        },
    };
}
