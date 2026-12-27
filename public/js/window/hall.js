// The stone hall, in meters. The nave runs along z; the window wall stands at z = 0 and the viewer looks toward it. Its floor is black stone under a skin of water.
import { DESK, buildDesk } from "./desk.js?v=20";
import { carveMuse } from "./muse.js?v=20";

export const HALL = {
    half: 8.2, bay: 7, bays: 6, vaulted: 5,       // half the nave's width, one bay, how many, how many have a vault
    first: 1.06,                                  // where the first piers stand: half sunk in the window wall, so its arches have a capital to spring from
    bend: 1.25, open: 2.35,                       // arch radius as a multiple of half its span; half an arcade arch's width
    core: 0.78, shaft: 0.25,                      // pier and colonnette radii
    arcade: 4.9, spring: 8.8, aisle: 13,          // where the arches between the piers begin, and the vault; the outer walls
    glass: 5.75, lip: 5.91, reveal: 6.65, face: 1.5, sill: 0.10,      // radius of the wheel, which stands half in the floor; its moldings from the inside out; the wall's face
    seat: { x: 0, z: 3.0, top: DESK.high },       // where the one who is interviewed sits, at a desk before the hub of the wheel
    muse: { x: 6.95, z: 1.75 },                   // where the little carved guest stands: at the foot of the arch, clear of everything
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Height of a pointed arch of half-span a above its springing, at distance x from its middle. */
const arch = (x, a, k = HALL.bend) => { const R = k * a, q = Math.abs(x) + R - a; return Math.sqrt(Math.max(0, R * R - q * q)); };
/** A point along that arch, pushed outward by u; also the length run along it. */
function along(a, u, t, k = HALL.bend) {
    const R = k * a, c = R - a, Q = R + u, end = Math.acos(Math.min(1, c / Q)), side = t < 0.5 ? -1 : 1, w = (t < 0.5 ? t * 2 : (1 - t) * 2) * end;
    return [side * (Q * Math.cos(w) - c), Q * Math.sin(w), t * 2 * end * R];
}
const arc = (cx, cy, r, from, to, n = 5) => Array.from({ length: n + 1 }, (_, i) => {
    const t = (from + (to - from) * i / n) * Math.PI / 180;
    return [cx + r * Math.cos(t), cy + r * Math.sin(t)];
});

/** What things are made of. After the point stands a number of their own, so that no two are cut alike. Everything from oak on belongs to the desk. */
export const STONE = { wall: 0, pier: 1, vault: 2, wedge: 3, shaft: 4, step: 5, fleece: 6, face: 7, bead: 8, oak: 9, linen: 10, rose: 11, hide: 12, brass: 13, bronze: 14, amber: 15 };

/** What everything in the hall is cut with. `detail` scales how finely curves are cut: 1 for a laptop, about 0.5 for a phone. */
function tools(detail = 1) {
    const V = [], I = [], cut = (n) => Math.max(2, Math.round(n * detail));

    /** A curved sheet: f(i, j) gives [x, y, z, u, v] for i, j in 0..1. */
    function sheet(nu, nv, f, stone, flip = false) {
        const base = V.length / 9, e = 1e-3;
        const across = (a, b) => cross(sub(f(Math.min(1, a + e), b), f(Math.max(0, a - e), b)), sub(f(a, Math.min(1, b + e)), f(a, Math.max(0, b - e))));
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
            const a = i / nu, b = j / nv, p = f(a, b), s = flip ? -1 : 1;
            let n = across(a, b);
            // Where it narrows to nothing it faces nowhere, and takes after what is next to it.
            if (Math.hypot(...n) < 1e-15) n = [across(a, Math.min(1, b + 4 * e)), across(a, Math.max(0, b - 4 * e))].sort((x, y) => Math.hypot(...y) - Math.hypot(...x))[0];
            n = unit(n);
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
    return { V, I, cut, sheet, sweep };
}

export function buildHall(H, detail = 1) {
    const bays = H.bays, HB = H.bay / 2, { V, I, cut, sheet, sweep } = tools(detail);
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
        const x = s * H.half, z = H.first + b * H.bay, near = b <= H.vaulted, out = H.core + H.shaft * 0.35;
        const colonnettes = [[0, out], [0, -out], [s * out, 0]].map((at) => [...at, H.shaft]);
        // The first pair is half sunk in the window wall, and its vault shafts with it.
        const climbing = b ? [[-s * (H.core + 0.05), 0, 0.21], [-s * (H.core - 0.03), 0.32, 0.135], [-s * (H.core - 0.03), -0.32, 0.135]] : [];
        lathe(x, z, [[1.37, 0], [1.37, 0.27], ...arc(1.31, 0.27, 0.06, 0, 90, cut(4)), [0.2, 0.33]], near ? 48 : 24, STONE.pier);
        foot(x, z, [[0, 0, H.core], ...colonnettes, ...climbing], 0.33, near ? 120 : 60);
        column(x, z, H.core, 0.34, H.arcade - 0.5, 0.5, near ? 56 : 32, near ? 6 : 3);
        for (const [dx, dz, r] of colonnettes) column(x + dx, z + dz, r, 0.34, H.arcade - 0.5, 0.5, near ? 20 : 12, near ? 6 : 3);
        for (const [dx, dz, r] of climbing) {
            column(x + dx, z + dz, r, 0.34, H.spring - 0.4, 0.4, near ? 18 : 12, near ? 9 : 4);
            // A ring ties each tall shaft to the pier where it passes the capital.
            if (near) lathe(x + dx, z + dz, [[r, H.arcade - 0.2], ...arc(r * 1.1, H.arcade - 0.12, 0.07, -80, 80, cut(6)), [r, H.arcade - 0.04]], 18, STONE.shaft);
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
    // The window wall, out to the vault, with three stepped moldings round the half wheel that stands on the floor. Drawn apart from the rest.
    const front = I.length;
    const wallTop = (x) => H.spring + arch(x, H.half) + 0.1, edge = (a) => {
        const c = Math.cos(a), s = Math.sin(a);
        let r = Math.abs(c) > 1e-6 ? (H.half + 0.1) / Math.abs(c) : 99;
        for (let i = 0, lo = H.reveal, hi = r; i < 24; i++) { const m = (lo + hi) / 2; if (m * s > wallTop(m * c)) hi = m; else lo = m; r = lo; }
        return r;
    };
    sheet(cut(96), cut(12), (i, j) => { const a = i * Math.PI, from = H.reveal - 0.05, r = from + (edge(a) - from) * j, x = r * Math.cos(a), y = r * Math.sin(a); return [x, y, H.face, x, y]; }, STONE.wall);
    const steps = 3, w = (H.reveal - H.lip - 0.12) / steps, d = (H.face - 0.42) / steps, section = [[H.lip, 0.02], [H.lip, 0.42]];
    for (let k = 0; k < steps; k++) {
        const r = H.lip + k * w, z = 0.42 + k * d;
        section.push([r + 0.03, z], ...arc(r + 0.03 + w * 0.28, z + 0.02, w * 0.28, 180, 20, cut(8)), [r + w * 0.7, z + d * 0.2], ...arc(r + w * 0.98, z + d * 0.52, d * 0.34, 240, 130, cut(6)), [r + w * 0.9, z + d * 0.94], [r + w, z + d]);
    }
    section.push([H.reveal - 0.1, H.face], [H.reveal - 0.1, H.face + 0.05], ...arc(H.reveal - 0.02, H.face + 0.05, 0.08, 180, 0, cut(6)), [H.reveal + 0.06, H.face]);
    sweep(section, cut(144), (r, z, t) => { const a = t * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r, z, a * H.glass]; }, STONE.wedge, true);
    // The sill the wheel turns behind.
    sweep([[0, H.sill], [0.35, H.sill], [0.36, H.sill - 0.01], [0.36, 0]], 24, (z, y, t) => { const x = (t * 2 - 1) * H.lip; return [x, y, z, x]; }, STONE.pier, true);
    carveMuse(H, sheet, STONE);
    const behind = I.length;
    // Aisles: end walls, outer walls, low roofs. They stay dark, but light spills into them.
    const length = bays * H.bay;
    for (const s of [-1, 1]) {
        sheet(8, cut(12), (i, j) => [s * (H.half + i * (H.aisle - H.half)), j * 9, H.face, s * (H.half + i * (H.aisle - H.half)), j * 9], STONE.wall, s < 0);
        sheet(cut(40), cut(10), (i, j) => [s * H.aisle, j * 9, i * length, i * length, j * 9], STONE.wall, s < 0);
        sheet(cut(40), cut(8), (i, j) => [s * (H.half + j * (H.aisle - H.half)), 7.7 + Math.sin(j * Math.PI) * 1.1, i * length, i * length, j * 4.6], STONE.vault, s > 0);
    }
    const desk = I.length;
    buildDesk(H, sheet, sweep, STONE, detail);
    return { vertices: new Float32Array(V), indices: new Uint32Array(I), count: V.length / 9, front, behind, desk };
}

const n = (x) => x.toFixed(4);
/** The same hall as a distance field, used once at load to work out how much light each point can receive. `desk` is the desk by itself, for its own hollows. */
export const hallField = (H) => `
const float A=${n(H.half)},BAY=${n(H.bay)},HB=${n(H.bay / 2)},FIRST=${n(H.first)},SPR=${n(H.spring)},WR=${n(H.glass)},WD=${n(H.face)};
float gate(vec2 p,float a,float k){float R=k*a;p.x=abs(p.x);return p.y<0.?p.x-a:length(p+vec2(R-a,0))-R;}
float field(vec3 p){float ax=abs(p.x),z=mod(p.z-FIRST+HB,BAY)-HB;vec2 q=vec2(ax-A,z);float d=length(q)-${n(H.core)},c=${n(H.core + H.shaft * 0.35)};
 d=min(d,length(vec2(q.x,abs(q.y)-c))-${n(H.shaft)});d=min(d,length(q-vec2(c,0))-${n(H.shaft)});d=min(d,length(q+vec2(${n(H.core + 0.05)},0))-.21);d=min(d,length(vec2(q.x+${n(H.core - 0.03)},abs(q.y)-.32))-.135);
 d=min(d,max(length(q)-1.31,p.y-.34));
 float zc=mod(p.z-FIRST,BAY)-HB,open=gate(vec2(zc,p.y-${n(H.arcade)}),${n(H.open)}+.3,${n(H.bend)});
 d=min(d,max(max(ax-A-.5,A-.5-ax),-open));
 float across=gate(vec2(p.x,p.y-SPR),A,${n(H.bend)}),side=gate(vec2(zc*A/HB,p.y-SPR),A,${n(H.bend)});
 d=min(d,ax<A?(p.y>SPR-.5?-min(across,side)*.75:9.):8.-p.y);
 d=min(d,p.y);d=min(d,${n(H.aisle)}-ax);
 float cone=mix(${n(H.lip)},${n(H.reveal)},clamp((p.z-.42)/(WD-.42),0.,1.));return min(d,max(p.z-WD,(cone-length(p.xy))*.8));}
float box(vec3 p,float x,float y,float z,vec3 b){vec3 q=abs(p-vec3(x,y,z))-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float desk(vec3 p){p-=vec3(${n(H.seat.x)},0,${n(H.seat.z + DESK.behind + DESK.deep)});p.x=abs(p.x);
 return min(min(box(p,0.,.7325,0.,vec3(${n(DESK.long)},.0125,${n(DESK.deep)})),box(p,0.,.655,0.,vec3(.7875,.066,.375))),min(box(p,.55,.3,0.,vec3(.2375,.3,.375)),box(p,0.,.3,-.21,vec3(.33,.3,.12))));}
`;
