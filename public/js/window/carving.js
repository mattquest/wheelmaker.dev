// The name over the window, cut into the wall as a letter cutter does it: with a chisel held at one angle, so that both walls of a stroke lean in alike
// and meet below its middle. How deep a point lies then depends on nothing but how far it is from the edge of its stroke.
const DENSE = 126;                           // points of the drawing to the height of a capital, which is the measure of everything here
const ROOM = 0.12;                           // flat stone round the letters
export const CAPITAL = 0.7, TRACK = 0.075;   // how tall the capitals of the face are, in ems, and the space added between two of them. The stylesheet has the same
export const LEADING = 1.62;                 // from one line to the next: a line of the page is as high as that, and reaches so far below the foot of its letters, in ems
export const BELOW = 0.265;
export const DEEP = 0.15;                    // the deepest a stroke can be cut
const BLOCKS = [-6, -2, 2, 6];               // about where the stones of a course meet, from the middle

/** The letters of a line and where each begins, in heights of a capital from its start. A point between two words is a small triangle, as the Romans cut it. */
function set(c, text, em) {
    const wide = (s) => c.measureText(s).width / em / CAPITAL, letters = [];
    let x = 0;
    [...text].forEach((letter, i, all) => {
        if (letter === "·") { letters.push([letter, x + wide(letter) / 2]); x += wide(letter) + TRACK; return; }
        const before = all[i - 1];
        if (before && before !== "·") x += wide(before + letter) - wide(before) - wide(letter);
        letters.push([letter, x]);
        x += wide(letter) + TRACK;
    });
    return { letters, wide: x - TRACK };
}

/** The points round one, and how much each says about which way an edge there runs. */
const ROUND = Array.from({ length: 25 }, (_, i) => [i % 5 - 2, Math.floor(i / 5) - 2]).map(([u, v]) => [u, v, Math.exp(-(u * u + v * v) / 2.5)]);
/**
 * How the stone lies where a drawing covers it: for each point the direction in which it falls away from the nearest edge, and how far off that is. `cover` says how much of a point the drawing
 * covers, 0 to 1. The edge runs somewhere through the points at the rim, and how much of them is covered tells where, so slanting strokes come out as smooth as upright ones.
 */
function depths(cover, w, h) {
    const near = new Int32Array(w * h).fill(-1), at = (i) => cover[i], out = new Float32Array(w * h * 3), FAR = 1e6;
    const rim = (i) => at(i) >= 0.5 && (at(i - 1) < 0.5 || at(i + 1) < 0.5 || at(i - w) < 0.5 || at(i + w) < 0.5);
    // First the nearest point of the rim in the same column, from above and from below.
    for (let x = 1; x < w - 1; x++) {
        for (let y = 1, last = -FAR; y < h - 1; y++) { if (rim(y * w + x)) last = y; near[y * w + x] = last; }
        for (let y = h - 2, last = FAR; y > 0; y--) { const i = y * w + x; if (near[i] === y) last = y; if (last - y < y - near[i]) near[i] = last; }
    }
    // Then the nearest of those in the same row: each stands for a parabola, and the lowest one counts.
    const stands = new Int32Array(w), from = new Float64Array(w);
    for (let y = 1; y < h - 1; y++) {
        const high = (x) => (near[y * w + x] - y) ** 2;
        let k = -1;
        for (let x = 1; x < w - 1; x++) {
            if (Math.abs(near[y * w + x]) >= FAR) continue;
            let s = -Infinity;
            for (; k >= 0; k--) { const p = stands[k]; s = (high(x) - high(p) + x * x - p * p) / (2 * (x - p)); if (s > from[k]) break; }
            stands[++k] = x;
            from[k] = k ? s : -Infinity;
        }
        for (let x = 1, last = k, j = 0; x < w - 1; x++) {
            const i = y * w + x;
            if (!at(i)) continue;
            while (j < last && from[j + 1] < x) j++;
            const X = stands[j], r = near[y * w + X] * w + X, dx = x - X, dy = y - near[y * w + X];
            let gx = 0, gy = 0;
            for (const [u, v, much] of ROUND) { const a = much * at(r + v * w + u); gx += u * a; gy += v * a; }
            const g = Math.hypot(gx, gy) || 1, rest = at(r) - 0.5;
            let far = (dx * gx + dy * gy) / g + rest;
            gx /= g;
            gy /= g;
            // Unless the edge does run on there, this is the inside of a corner, and round that the stone falls away on all sides.
            if (far > 2.5 && at(Math.round(y - gy * (far + 0.9)) * w + Math.round(x - gx * (far + 0.9))) >= 0.5) { far = Math.hypot(dx, dy); gx = dx / far; gy = dy / far; far += rest; }
            out.set([gx * at(i), -gy * at(i), Math.max(0, far)], i * 3);
        }
    }
    return out;
}

/**
 * Cuts `lines`. The picture holds how the stone slopes, to the right (red) and upwards (green), and how deep it lies (blue). `box` says where it goes, from the middle of the last line's foot:
 * left, bottom, width and height. `joints` are the places where the stones of each course meet, the lowest course first: no letter stands across one.
 */
export function carve(lines) {
    const canvas = document.createElement("canvas"), c = canvas.getContext("2d", { willReadFrequently: true }), em = DENSE / CAPITAL, font = c.font = `${em}px Cinzel`, rows = lines.map((text) => set(c, text, em)), joints = [];
    const across = Math.max(...rows.map(({ wide }) => wide)) + 2 * ROOM, up = 1 + LEADING * (lines.length - 1) + 2 * ROOM, dense = Math.min(DENSE, 2046 / across), w = canvas.width = Math.ceil(across * dense), h = canvas.height = Math.ceil(up * dense);
    c.font = font.replace(/[\d.]+px/, `${dense / CAPITAL}px`);
    rows.forEach(({ letters, wide }, i) => {
        const left = w / 2 - wide * dense / 2, foot = h - (ROOM + (lines.length - 1 - i) * LEADING) * dense;
        for (const [letter, x] of letters) {
            if (letter !== "·") { c.fillText(letter, left + x * dense, foot); continue; }
            const r = 0.085 * dense;
            c.fill(new Path2D(`M${left + x * dense - r} ${foot - 0.5 * dense - r}h${2 * r}l${-r} ${2 * r}z`));
        }
        const gaps = letters.slice(1).map(([, x]) => x - TRACK / 2 - wide / 2);
        joints.unshift(BLOCKS.map((x) => (Math.abs(x) > wide / 2 ? x : gaps.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)))));
    });
    const { data } = c.getImageData(0, 0, w, h), cover = new Float32Array(w * h);
    for (let i = 0; i < cover.length; i++) cover[i] = data[i * 4 + 3] / 255;
    const cut = depths(cover, w, h);
    for (let i = 0; i < cover.length; i++) {
        data[i * 4] = 128 + 127 * cut[i * 3];
        data[i * 4 + 1] = 128 + 127 * cut[i * 3 + 1];
        data[i * 4 + 2] = 255 * Math.min(1, cut[i * 3 + 2] / dense / DEEP);
        data[i * 4 + 3] = 255;
    }
    return { image: new ImageData(data, w, h), joints, box: [-w / dense / 2, -ROOM, w / dense, h / dense] };
}

/**
 * What is written on the stepping stones, white on black and word for word where the page has it. `stones` are their boxes on the page, each with its `node`. The picture covers all of them,
 * with at most `most` pixels, and no side of it is longer than `longest`.
 */
export function inscribe(stones, most, longest) {
    const edge = (side, pick) => pick(...stones.map((s) => s[side])), left = edge("left", Math.min), top = edge("top", Math.min), wide = edge("right", Math.max) - left, high = edge("bottom", Math.max) - top;
    const sharp = Math.min(2, Math.sqrt(most / wide / high), longest / Math.max(wide, high)), canvas = document.createElement("canvas"), c = canvas.getContext("2d"), range = document.createRange();
    canvas.width = wide * sharp;
    canvas.height = high * sharp;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = "#fff";
    for (const { node } of stones) for (const texts = document.createTreeWalker(node, NodeFilter.SHOW_TEXT); texts.nextNode();) {
        const text = texts.currentNode, { fontStyle, fontWeight, fontSize, fontFamily, letterSpacing, textDecorationLine, textUnderlineOffset } = getComputedStyle(text.parentElement);
        c.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
        if ("letterSpacing" in c) c.letterSpacing = letterSpacing === "normal" ? "0px" : letterSpacing;
        for (const { 0: word, index } of text.data.matchAll(/[^\s-]+-?|-/g)) {
            range.setStart(text, index);
            range.setEnd(text, index + word.length);
            const box = range.getBoundingClientRect(), { width, fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = c.measureText(word), foot = (box.height + up - down) / 2;
            c.setTransform(canvas.width / wide * box.width / width, 0, 0, canvas.height / high, (box.left - left) * canvas.width / wide, (box.top + scrollY - top) * canvas.height / high);
            c.fillText(word, 0, foot);
            if (textDecorationLine === "underline") c.fillRect(0, foot + parseFloat(textUnderlineOffset), width, 1);
        }
    }
    return canvas;
}
