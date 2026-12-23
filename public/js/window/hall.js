// The stone hall, in meters. The nave runs along z; the window wall stands at z = 0 and the viewer looks toward it.
import { carveMuse } from "./muse.js?v=15";

const COMMON = {
    half: 6.4, bay: 7, bays: 6, vaulted: 5,       // half the nave's width, one bay, how many, how many have a vault
    first: 1.06,                                  // where the first piers stand: half sunk in the window wall, so its arches have a capital to spring from
    bend: 1.25, open: 2.35,                       // arch radius as a multiple of half its span; half an arcade arch's width
    core: 0.78, shaft: 0.25,                      // pier and colonnette radii
    glass: 4.2, reveal: 5.4, face: 1.5,           // glass radius, outer edge of its moldings, wall face
    aisle: 11, ledge: 0.42,
};
// Four groups of candles, one for each box of the contact form: where they stand, how many, how bright, and how much of that burns all day.
// On a wide screen the first is on tall iron holders at the foot of the nearest pier, beside the words. The others stand on the ledge.
const WIDE = [{ x: -5.06, z: 8.25, many: 5, stand: 0.72, power: 0.15, low: 0.6 }, { x: -1.9, z: 1.72, many: 3, power: 0.16, low: 0 }, { x: 0.8, z: 1.70, many: 7, power: 0.16, low: 0.6 }, { x: 3.0, z: 1.72, many: 4, power: 0.16, low: 0 }];
const TALL = [{ x: -3.0, z: 1.72, many: 5, power: 0.16, low: 0 }, { x: -1.0, z: 1.70, many: 3, power: 0.16, low: 0 }, { x: 1.1, z: 1.70, many: 7, power: 0.16, low: 0.6 }, { x: 3.1, z: 1.72, many: 4, power: 0.16, low: 0 }];
// Where the one who is interviewed sits: at a stone desk on the floor below the wheel, small and off to one side. `top` is how high the desk is.
// On a tall screen the wheel hangs too high to be seen from down there, so for the interview the desk stands up in a gallery instead.
const NAVE = { x: 1.2, z: 2.9, top: 0.72 }, FOOT = { x: 2.3, z: 2.9, top: 0.72 }, GALLERY = { x: 0, z: 11.4, top: 5 };
// Where on the ledge the little carved guest stands: clear of the candles, and never behind the one who is interviewed.
const MUSE = { wide: -2.95, tall: -2 };
/** On a wide screen the wheel stands low and close. On a tall one it hangs high, so words fit on the wall beneath it. `below` is how much of the beams is left for someone looking down through them, and `fill` how much soft light the paving gets. */
export const hallFor = (tall) => ({ ...COMMON, muse: tall ? MUSE.tall : MUSE.wide, ...(tall ? { windowY: 12.6, spring: 13.6, arcade: 6.6, below: 0.25, fill: 3.6, candles: TALL, seat: FOOT, set: GALLERY } : { windowY: 6.4, spring: 8.8, arcade: 4.9, below: 0.5, fill: 1.8, candles: WIDE, seat: NAVE, set: NAVE }) });

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Height of a pointed arch of half-span a above its springing, at distance x from its middle. */
const arch = (x, a, k = COMMON.bend) => { const R = k * a, q = Math.abs(x) + R - a; return Math.sqrt(Math.max(0, R * R - q * q)); };
/** A point along that arch, pushed outward by u; also the length run along it. */
function along(a, u, t, k = COMMON.bend) {
    const R = k * a, c = R - a, Q = R + u, end = Math.acos(Math.min(1, c / Q)), side = t < 0.5 ? -1 : 1, w = (t < 0.5 ? t * 2 : (1 - t) * 2) * end;
    return [side * (Q * Math.cos(w) - c), Q * Math.sin(w), t * 2 * end * R];
}
const arc = (cx, cy, r, from, to, n = 5) => Array.from({ length: n + 1 }, (_, i) => {
    const t = (from + (to - from) * i / n) * Math.PI / 180;
    return [cx + r * Math.cos(t), cy + r * Math.sin(t)];
});

export const STONE = { wall: 0, pier: 1, vault: 2, floor: 3, wedge: 4, shaft: 5, desk: 6, fleece: 7, face: 8, bead: 9 };

/** The desk in meters: half its length and half its depth, both whole numbers of the rings carved on it, and how far its front stands before the one who sits at it. */
export const DESK = { long: 0.88, deep: 0.24, front: 0.26 };

/** `detail` scales how finely curves are cut: 1 for a laptop, about 0.5 for a phone. */
export function buildHall(H, detail = 1) {
    const bays = H.bays, HB = H.bay / 2, V = [], I = [], cut = (n) => Math.max(2, Math.round(n * detail));

    /** A curved sheet: f(i, j) gives [x, y, z, u, v] for i, j in 0..1. */
    function sheet(nu, nv, f, stone, flip = false) {
        const base = V.length / 9, e = 1e-3;
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
            const a = i / nu, b = j / nv, p = f(a, b);
            const du = sub(f(Math.min(1, a + e), b), f(Math.max(0, a - e), b)), dv = sub(f(a, Math.min(1, b + e)), f(a, Math.max(0, b - e)));
            const n = unit(cross(du, dv)), s = flip ? -1 : 1;
            V.push(p[0], p[1], p[2], n[0] * s, n[1] * s, n[2] * s, p[3], p[4], stone);
        }
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
            const a = base + j * (nu + 1) + i, c = a + nu + 1;
            I.push(a, a + 1, c, a + 1, c + 1, c);
        }
    }
    /** A molding: a cross-section carried along a path. Edges sharper than 35 degrees stay sharp. */
    function sweep(section, nv, place, stone, flip = false) {
        const N = section.length, normals = [];
        for (let i = 0; i < N - 1; i++) { const x = section[i + 1][0] - section[i][0], y = section[i + 1][1] - section[i][1], l = Math.hypot(x, y) || 1; normals.push([-y / l, x / l]); }
        const smooth = (i, k) => k >= 0 && k < N - 1 && normals[k][0] * normals[i][0] + normals[k][1] * normals[i][1] > 0.8;
        let run = 0;
        for (let i = 0; i < N - 1; i++) {
            const m = normals[i], mix = (k) => (smooth(i, k) ? [normals[k][0] + m[0], normals[k][1] + m[1]] : m), n0 = mix(i - 1), n1 = mix(i + 1);
            const length = Math.hypot(section[i + 1][0] - section[i][0], section[i + 1][1] - section[i][1]), base = V.length / 9;
            for (let j = 0; j <= nv; j++) for (const [k, n] of [[i, n0], [i + 1, n1]]) {
                const p = place(section[k][0], section[k][1], j / nv), q = place(section[k][0] + n[0] * 1e-3, section[k][1] + n[1] * 1e-3, j / nv);
                const w = unit(sub(q, p)), s = flip ? -1 : 1;
                V.push(p[0], p[1], p[2], w[0] * s, w[1] * s, w[2] * s, p[3], run + (k > i ? length : 0), stone);
            }
            for (let j = 0; j < nv; j++) { const a = base + j * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
            run += length;
        }
    }
    const lathe = (cx, cz, section, n, stone, leaf = () => 0) => sweep(section, cut(n), (r, y, t) => { const a = t * 2 * Math.PI, q = r + leaf(y, a); return [cx + q * Math.cos(a), y, cz + q * Math.sin(a), a * section[0][0]]; }, stone, true);
    /** A base cut in one piece for a cluster of shafts [x, z, r]: a roll, a hollow and a smaller roll that follow the outline of the cluster. */
    function foot(cx, cz, shafts, y, n) {
        const reach = (a) => Math.max(...shafts.map(([x, z, r]) => { const h = r * r - (x * Math.sin(a) - z * Math.cos(a)) ** 2; return h > 0 ? x * Math.cos(a) + z * Math.sin(a) + Math.sqrt(h) : 0; }));
        const outline = (a) => { let sum = 0; for (let i = -3; i <= 3; i++) sum += reach(a + i * 0.022); return sum / 7; };        // its inner corners are rounded
        const section = [[0.18, 0], [0.18, 0.09], ...arc(0.125, 0.15, 0.06, -90, 90, cut(n > 100 ? 9 : 5)), [0.11, 0.222], [0.082, 0.245], [0.064, 0.28], [0.060, 0.32], [0.068, 0.352], ...arc(0.030, 0.40, 0.046, -60, 90, cut(n > 100 ? 8 : 4)), [0.012, 0.465], [-0.03, 0.50]];
        const steps = cut(n), ring = Array.from({ length: steps + 1 }, (_, i) => {       // points of the outline, and which way is out from each
            const a = i / steps * 2 * Math.PI, r = outline(a), slope = (outline(a + 0.01) - outline(a - 0.01)) / 0.02, l = Math.hypot(r, slope), c = Math.cos(a), s = Math.sin(a);
            return [cx + r * c, cz + r * s, (r * c + slope * s) / l, (r * s - slope * c) / l, a * 1.1];
        });
        sweep(section.map(([u, v]) => [u, y + v]), steps, (u, v, t) => { const [x, z, ox, oz, run] = ring[Math.round(t * steps)]; return [x + u * ox, v, z + u * oz, run]; }, STONE.pier, true);
    }
    const capital = (r, y, h) => [[r, y], ...arc(r * 1.03, y + h * 0.07, h * 0.055, -90, 90, cut(4)), [r * 1.0, y + h * 0.14], [r * 1.02, y + h * 0.34], [r * 1.06, y + h * 0.52], [r * 1.14, y + h * 0.64], [r * 1.18, y + h * 0.69], [r * 1.09, y + h * 0.71], [r * 1.20, y + h * 0.73], [r * 1.25, y + h * 0.78], [r * 1.25, y + h * 0.985], [r * 1.24, y + h], [0, y + h]];
    const column = (cx, cz, r, from, top, head, n, rows) => {
        const own = Math.abs(Math.sin(cx * 12.9 + cz * 78.2)) * 0.9, stone = (r < 0.3 ? STONE.shaft : STONE.pier) + own;      // no two columns are cut alike
        lathe(cx, cz, Array.from({ length: rows + 1 }, (_, i) => [r, from + (top - from) * i / rows]), n, stone);
        const curl = (y, a) => { const f = (y - top) / head; return f > 0.3 && f < 0.74 ? r * 0.13 * Math.max(0, Math.cos(a * 8)) * Math.sin((f - 0.3) / 0.44 * Math.PI * 0.62) : 0; };
        lathe(cx, cz, capital(r, top, head), Math.max(n, 40), stone, curl);
    };
    // One molded order of an arch: fillet, hollow, roll, hollow, fillet (u runs into the stone, v across the soffit).
    const order = (w, d) => [[d, 0], [0.10, 0], [0.10, 0.02], ...arc(0, 0.02, 0.10, 20, 90, cut(3)), [0.04, w * 0.36], ...arc(0.03, w / 2, 0.11, -130, -230, cut(7)), [0.04, w * 0.64], [0.10, w - 0.02], [0.10, w], [d, w]];

    // Piers: a drum with three colonnettes, on a plinth, and three slender shafts that climb to the vault. The nearest come first, so what they hide is never lit.
    for (let b = bays; b >= 0; b--) for (const s of [-1, 1]) {
        // `fine` is for the pier the viewer stands beside.
        const x = s * H.half, z = H.first + b * H.bay, near = b <= H.vaulted, fine = b === 1 && detail === 1, out = H.core + H.shaft * 0.35;
        const colonnettes = [[0, out], [0, -out], [s * out, 0]].map((at) => [...at, H.shaft]);
        // The first pair is half sunk in the window wall, and its vault shafts with it.
        const climbing = b ? [[-s * (H.core + 0.05), 0, 0.21], [-s * (H.core - 0.03), 0.32, 0.135], [-s * (H.core - 0.03), -0.32, 0.135]] : [];
        lathe(x, z, [[1.37, 0], [1.37, 0.27], ...arc(1.31, 0.27, 0.06, 0, 90, cut(4)), [0.2, 0.33]], fine ? 96 : near ? 40 : 24, STONE.pier);
        foot(x, z, [[0, 0, H.core], ...colonnettes, ...climbing], 0.33, fine ? 240 : near ? 100 : 60);
        column(x, z, H.core, 0.34, H.arcade - 0.5, 0.5, fine ? 96 : near ? 48 : 32, near ? 6 : 3);
        for (const [dx, dz, r] of colonnettes) column(x + dx, z + dz, r, 0.34, H.arcade - 0.5, 0.5, fine ? 40 : 14, near ? 6 : 3);
        for (const [dx, dz, r] of climbing) {
            column(x + dx, z + dz, r, 0.34, H.spring - 0.4, 0.4, fine ? 40 : 12, near ? 9 : 4);
            // A ring ties each tall shaft to the pier where it passes the capital.
            if (near) lathe(x + dx, z + dz, [[r, H.arcade - 0.2], ...arc(r * 1.1, H.arcade - 0.12, 0.07, -80, 80, cut(6)), [r, H.arcade - 0.04]], fine ? 40 : 14, STONE.shaft);
        }
    }
    // Arcade walls with two molded orders to each arch.
    for (let b = bays - 1; b >= 0; b--) for (const s of [-1, 1]) {
        const zc = H.first + b * H.bay + HB, x = s * (H.half - 0.5), steps = cut(b < H.vaulted ? 34 : 22);
        for (const [w, off] of [[0.55, 0], [1.0, 0.24]]) sweep(order(w, 0.24).map(([u, v]) => [u + off, v - w / 2]), steps, (u, v, t) => { const p = along(H.open, u, t); return [s * H.half + v, H.arcade + p[1], zc + p[0], p[2]]; }, STONE.wedge);
        const top = (z) => H.spring + arch(z, HB) * arch(0, H.half) / arch(0, HB);
        sheet(steps, cut(10), (i, j) => { const p = along(H.open, 0.45, i), y = H.arcade + p[1]; return [x, y + (top(p[0]) - y) * j, zc + p[0], zc + p[0], y + (top(p[0]) - y) * j]; }, STONE.wall, s < 0);
        for (const q of [-1, 1]) sheet(2, cut(8), (i, j) => { const z = q * (H.open + 0.45 + i * (HB - H.open - 0.45)), y = H.arcade - 0.05 + (top(z) - H.arcade) * j; return [x, y, zc + z, zc + z, y]; }, STONE.wall, s * q < 0);
    }
    // The vault: its height follows the lower of the two crossing arches, so the groins fall on the diagonals.
    for (let b = 0; b < Math.min(bays, H.vaulted); b++) {
        const zc = H.first + b * H.bay + HB, A = H.half, rise = (u) => arch(u * A, A);
        for (const [across, q] of [[0, 1], [0, -1], [1, 1], [1, -1]]) sheet(cut(18), cut(12), (i, j) => {
            const l = (i * 2 - 1) * j, S = across ? l : q * j, T = across ? q * j : l;
            return [S * A, H.spring + rise(Math.abs(l)), zc + T * HB, across ? S * A : zc + T * HB, across ? T * HB : S * A];
        }, STONE.vault, (across ? -1 : 1) * q > 0);
        const rib = (w, d) => [[0.02, -w / 2], [-d * 0.45, -w / 2], [-d * 0.55, -w * 0.3], ...arc(-d * 0.72, 0, w * 0.27, 230, 130, cut(7)), [-d * 0.55, w * 0.3], [-d * 0.45, w / 2], [0.02, w / 2]];
        for (const q of [1, -1]) {
            const D = Math.hypot(A, HB), cx = A / D, cz = q * HB / D;
            sweep(rib(0.36, 0.38), cut(36), (u, v, t) => {
                const w = 2 * t - 1, h = 1e-3, y = arch(w * A, A), g = (arch((w + h) * A, A) - arch((w - h) * A, A)) / (2 * h * D), l = Math.hypot(1, g), e = w * D - u * g / l;
                return [e * cx - v * cz, H.spring + y + u / l, zc + e * cz + v * cx, w * D];
            }, STONE.wedge, true);
        }
        sweep(rib(0.66, 0.46), cut(36), (u, v, t) => { const p = along(A, u, t); return [p[0], H.spring + p[1], b ? H.first + b * H.bay + v : H.face + 0.1 + v, p[2]]; }, STONE.wedge);
    }
    // The window wall, out to the vault, and three stepped moldings around the opening. Drawn apart from the rest.
    const front = I.length;
    const wallTop = (x) => H.spring + arch(x, H.half) + 0.1, edge = (a) => {
        const c = Math.cos(a), s = Math.sin(a);
        let r = Math.abs(c) > 1e-6 ? (H.half + 0.1) / Math.abs(c) : 99;
        if (s < 0) r = Math.min(r, H.windowY / -s);
        else for (let i = 0, lo = H.reveal, hi = r; i < 24; i++) { const m = (lo + hi) / 2; if (H.windowY + m * s > wallTop(m * c)) hi = m; else lo = m; r = lo; }
        return r;
    };
    sheet(cut(128), cut(12), (i, j) => { const a = i * 2 * Math.PI, from = H.reveal - 0.05, r = from + (Math.max(edge(a), H.reveal) - from) * j, x = r * Math.cos(a), y = H.windowY + r * Math.sin(a); return [x, y, H.face, x, y]; }, STONE.wall);
    const inner = H.glass * 1.065, steps = 3, w = (H.reveal - inner - 0.12) / steps, d = (H.face - 0.42) / steps, section = [[inner, 0.02], [inner, 0.42]];
    for (let k = 0; k < steps; k++) {
        const r = inner + k * w, z = 0.42 + k * d;
        section.push([r + 0.03, z], ...arc(r + 0.03 + w * 0.28, z + 0.02, w * 0.28, 180, 20, cut(8)), [r + w * 0.7, z + d * 0.2], ...arc(r + w * 0.98, z + d * 0.52, d * 0.34, 240, 130, cut(6)), [r + w * 0.9, z + d * 0.94], [r + w, z + d]);
    }
    section.push([H.reveal - 0.1, H.face], [H.reveal - 0.1, H.face + 0.05], ...arc(H.reveal - 0.02, H.face + 0.05, 0.08, 180, 0, cut(6)), [H.reveal + 0.06, H.face]);
    sweep(section, cut(144), (r, z, t) => { const a = t * 2 * Math.PI; return [Math.cos(a) * r, H.windowY + Math.sin(a) * r, z, a * H.glass]; }, STONE.wedge, true);
    // A stone ledge along the foot of the wall, for candles.
    sweep([[0, H.ledge], [0.40, H.ledge], ...arc(0.40, H.ledge - 0.035, 0.035, 90, -90, cut(4)), [0.36, H.ledge - 0.09], [0.32, H.ledge - 0.15], [0.32, 0]], 40, (u, y, t) => { const x = (t * 2 - 1) * (H.half - 0.2); return [x, y, H.face + u, x]; }, STONE.pier, true);
    carveMuse(H, sheet, STONE);
    const behind = I.length;
    // Aisles: end walls, outer walls, low roofs. They stay dark, but light spills into them.
    const length = bays * H.bay, lit = length;
    for (const s of [-1, 1]) {
        sheet(8, cut(12), (i, j) => [s * (H.half + i * (H.aisle - H.half)), j * 9, H.face, s * (H.half + i * (H.aisle - H.half)), j * 9], STONE.wall, s < 0);
        sheet(cut(40), cut(10), (i, j) => [s * H.aisle, j * 9, i * lit, i * lit, j * 9], STONE.wall, s < 0);
        sheet(cut(40), cut(8), (i, j) => [s * (H.half + j * (H.aisle - H.half)), 7.7 + Math.sin(j * Math.PI) * 1.1, i * lit, i * lit, j * 4.6], STONE.vault, s > 0);
    }
    sheet(cut(60), cut(140), (i, j) => [(i * 2 - 1) * H.aisle, 0, j * (length + 8), (i * 2 - 1) * H.aisle, j * (length + 8)], STONE.floor, true);
    // The desk: four sides and a top, cut from one block. Its edge is rounded; the carving on its sides is drawn by the shader, which counts from the foot up.
    const desk = I.length, { x: cx, z: cz, top } = H.seat, { long, deep, front: ahead } = DESK, middle = cz + ahead - deep, lip = 0.003;
    const side = [[0, top - 0.72], [0, top - 0.062], ...arc(lip, top - 0.054, 0.005, -90, 90, cut(4)), [lip, top - 0.0485], ...arc(0.006, top - 0.037, 0.0105, 250, 110, cut(6)), [lip, top - 0.026], ...arc(lip, top - 0.0125, 0.0125, -90, 90, cut(8))];
    for (const [a, b, c, s] of [[long, deep, 1, 0], [deep, long, 0, 1], [long, deep, -1, 0], [deep, long, 0, -1]]) sweep(side, 6, (u, y, t) => {
        // Every side is flat up to its corners, where it meets the next at a slant. The faces beside them are too narrow to see.
        const w = [-1, -0.999, -0.5, 0, 0.5, 0.999, 1][Math.round(t * 6)], along = w * a + (Math.abs(w) === 1 ? w * u : 0), out = b + u;
        return [cx + along * c + out * s, y, middle + out * c - along * s, w * a];
    }, STONE.desk, true);
    sheet(4, 2, (i, j) => { const x = (i * 2 - 1) * (long + lip), z = (j * 2 - 1) * (deep + lip); return [cx + x, top, middle + z, x, z + 1.5]; }, STONE.desk, true);
    return { vertices: new Float32Array(V), indices: new Uint32Array(I), count: V.length / 9, front, behind, desk };
}

const n = (x) => x.toFixed(4);
/** The same hall as a distance field, used once at load to work out how much light each point can receive. */
export const hallField = (H) => `
const float A=${n(H.half)},BAY=${n(H.bay)},HB=${n(H.bay / 2)},FIRST=${n(H.first)},SPR=${n(H.spring)},WY=${n(H.windowY)},WR=${n(H.glass)},WD=${n(H.face)},WO=${n(H.reveal)};
float gate(vec2 p,float a,float k){float R=k*a;p.x=abs(p.x);return p.y<0.?p.x-a:length(p+vec2(R-a,0))-R;}
float field(vec3 p){float ax=abs(p.x),z=mod(p.z-FIRST+HB,BAY)-HB;vec2 q=vec2(ax-A,z);float d=length(q)-${n(H.core)},c=${n(H.core + H.shaft * 0.35)};
 d=min(d,length(vec2(q.x,abs(q.y)-c))-${n(H.shaft)});d=min(d,length(q-vec2(c,0))-${n(H.shaft)});d=min(d,length(q+vec2(${n(H.core + 0.05)},0))-.21);d=min(d,length(vec2(q.x+${n(H.core - 0.03)},abs(q.y)-.32))-.135);
 d=min(d,max(length(q)-1.31,p.y-.34));
 float zc=mod(p.z-FIRST,BAY)-HB,open=gate(vec2(zc,p.y-${n(H.arcade)}),${n(H.open)}+.3,${n(H.bend)});
 d=min(d,max(max(ax-A-.5,A-.5-ax),-open));
 float across=gate(vec2(p.x,p.y-SPR),A,${n(H.bend)}),side=gate(vec2(zc*A/HB,p.y-SPR),A,${n(H.bend)});
 d=min(d,ax<A?(p.y>SPR-.5?-min(across,side)*.75:9.):8.-p.y);
 d=min(d,p.y);d=min(d,${n(H.aisle)}-ax);
 float r=length(p.xy-vec2(0,WY)),cone=mix(WR*1.065,WO,clamp((p.z-.42)/(WD-.42),0.,1.));d=min(d,max(p.z-WD,(cone-r)*.8));
 d=min(d,max(max(p.z-WD-.4,p.y-${n(H.ledge)}),ax-A+.2));return d;}
`;
