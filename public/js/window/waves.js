// The water in the hall. Every wave on it runs as fast as a real one of its length, and dies down as a real one does: ripples are gone within seconds, while the swell takes half a minute
// or more to run off down the nave. Then the water lies almost still, but never quite: the air that moves through a hall this size sees to that.
import { random } from "./network.js?v=22";

export const WAVES = 20;
const LONG = 3.4, SHORT = 0.10;              // from the longest to the shortest, in meters
const DEEP = 0.45, NAVE = 30;                // how deep the water is, and how far a wave has to run until it has spread too thin to be seen
const G = 9.81, SKIN = 7.3e-5, THICK = 1e-6;  // what pulls a wave flat: gravity, and the surface's own tension. And how thick the liquid is
const STIRRED = 0.0025, AIR = 0.00050;       // how steep each wave is once the water has been stirred up, and how steep the air alone keeps the long ones

export function createWaves(seed) {
    const next = random(seed ^ 0x3A7E12), waves = Array.from({ length: WAVES }, (_, i) => {
        const long = LONG * (SHORT / LONG) ** ((i + next()) / WAVES), k = 2 * Math.PI / long, way = 2 * Math.PI * next(), pace = Math.sqrt((G * k + SKIN * k ** 3) * Math.tanh(k * DEEP));
        // It loses its strength in the skin of dust that all still water has, along the bed, and by running off, as fast as its kind of wave carries it.
        const bed = 2 * k * DEEP, fades = k * Math.sqrt(THICK * pace / 8) + k * Math.sqrt(THICK * pace / 2) / Math.sinh(bed) + pace / k / 2 * (1 + bed / Math.sinh(bed)) / NAVE;
        return { x: k * Math.cos(way), z: k * Math.sin(way), k, pace, fades, at: 2 * Math.PI * next(), least: AIR * Math.min(1, long / 0.8), steep: 0 };
    });
    const list = new Float32Array(WAVES * 4);
    return {
        /** Something has shaken the water: 1 is as much as all the glass that falls into it in the opening. */
        stir(much) { for (const w of waves) w.steep = Math.min(STIRRED, Math.hypot(w.steep, STIRRED * much)); },
        /** Lets them run on for `dt` seconds. */
        step(dt) {
            for (const w of waves) {
                w.at = (w.at + w.pace * dt) % (2 * Math.PI);
                w.steep = w.least + (w.steep - w.least) * Math.exp(-w.fades * dt);
            }
        },
        /** For each wave which way it runs, how far along it is, and how high it is. */
        get list() {
            waves.forEach((w, i) => list.set([w.x, w.z, w.at, w.steep / w.k], i * 4));
            return list;
        },
    };
}
