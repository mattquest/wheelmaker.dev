// Cuts the headings into the stone and gilds them, so they catch whatever light the window throws.
// The real words stay in the page, see-through, for selecting, searching and reading aloud.
const PAD = 8;            // room around the letters, in page pixels

/** The heading's words exactly where the browser has set them, `scale` pixels to a page pixel. */
function letters(node, scale) {
    const box = node.getBoundingClientRect(), style = getComputedStyle(node), range = document.createRange(), lines = [];
    const texts = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);          // a browser that translates the page wraps its words in elements of its own
    for (let text; (text = texts.nextNode());) for (const { 0: word, index } of text.data.matchAll(/\S+/g)) {
        range.setStart(text, index);
        range.setEnd(text, index + word.length);
        const { left, top, height } = range.getBoundingClientRect(), line = lines.at(-1);
        if (line && Math.abs(line.y - (top - box.top)) < 2) line.words += ` ${word}`;
        else lines.push({ words: word, x: left - box.left, y: top - box.top, height });
    }
    const canvas = document.createElement("canvas"), c = canvas.getContext("2d", { willReadFrequently: true });
    canvas.width = Math.ceil((box.width + 2 * PAD) * scale);
    canvas.height = Math.ceil((box.height + 2 * PAD) * scale);
    c.scale(scale, scale);
    c.font = `${style.fontSize} ${style.fontFamily}`;
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = c.measureText("M");
    for (const { words, x, y, height } of lines) c.fillText(words, PAD + x, PAD + y + (height - up - down) / 2 + up);
    return c;
}

/** How far each pixel is inside its letter, or outside if negative: the exact distances of Felzenszwalb and Huttenlocher. */
function distances({ data, width: w, height: h }) {
    const FAR = 1e10, outside = new Float64Array(w * h), inside = new Float64Array(w * h);
    const n = Math.max(w, h), f = new Float64Array(n), z = new Float64Array(n + 1), v = new Uint16Array(n);
    for (let i = 0; i < w * h; i++) {
        const d = 0.5 - data[i * 4 + 3] / 255;                 // the browser's own smoothing says where in the pixel the edge runs
        outside[i] = d === 0.5 ? FAR : Math.max(0, d) ** 2;
        inside[i] = d === -0.5 ? FAR : Math.max(0, -d) ** 2;
    }
    function line(g, from, step, length) {
        v[0] = 0;
        z[0] = -FAR;
        z[1] = FAR;
        f[0] = g[from];
        for (let q = 1, k = 0, s = 0; q < length; q++) {
            f[q] = g[from + q * step];
            do s = (f[q] - f[v[k]] + q * q - v[k] * v[k]) / (q - v[k]) / 2; while (s <= z[k] && --k > -1);
            v[++k] = q;
            z[k] = s;
            z[k + 1] = FAR;
        }
        for (let q = 0, k = 0; q < length; q++) {
            while (z[k + 1] < q) k++;
            g[from + q * step] = f[v[k]] + (q - v[k]) ** 2;
        }
    }
    for (const g of [outside, inside]) {
        for (let x = 0; x < w; x++) line(g, x, w, h);
        for (let y = 0; y < h; y++) line(g, y * w, 1, w);
    }
    return Float32Array.from(outside, (d, i) => Math.sqrt(inside[i]) - Math.sqrt(d));
}

/** Takes over one heading of the page. */
export function createGilding(node, scene) {
    const canvas = document.createElement("canvas"), c = canvas.getContext("2d");
    canvas.className = "gilt";
    let cut = null, clip = null, shape = "", lit = "", scale = 1, box = null;
    const heading = {
        floor: Boolean(node.closest(".floor")),
        /** Notes where the heading is now. It is cut afresh only if its size has changed. */
        lay(sharpness) {
            const r = node.getBoundingClientRect(), now = `${r.width} ${r.height} ${sharpness}`;
            box = { left: r.left, top: r.top + scrollY, bottom: r.bottom + scrollY, small: parseFloat(getComputedStyle(node).fontSize) < 64 };
            scale = sharpness;
            if (cut && now !== shape) heading.drop();
            shape = now;
        },
        get ready() { return Boolean(cut); },
        cut() {
            const ink = letters(node, scale), { width: w, height: h } = ink.canvas, deep = distances(ink.getImageData(0, 0, w, h)), edge = ink.createImageData(w, h);
            cut = scene.setLetters(deep, w, h);
            // What to keep of the lit picture: the letters, and a hair of shadowed stone around them.
            for (let i = 0; i < w * h; i++) edge.data[i * 4 + 3] = 255 * (deep[i] / scale * 0.8 + 1);
            ink.putImageData(edge, 0, 0);
            clip = ink.canvas;
            Object.assign(canvas, { width: w, height: h });
            Object.assign(canvas.style, { left: `${-PAD}px`, top: `${-PAD}px`, width: `${w / scale}px`, height: `${h / scale}px` });
            node.append(canvas);
            node.classList.add("gilded");
            lit = "";
        },
        /** Lights it, if it is on the screen or nearly so and the light has changed. `at(x, y, floor)` gives its place in the hall. */
        draw(light, S, L, at) {
            if (box.bottom < S - 200 || box.top > S + L + 200) return;
            if (!cut) heading.cut();
            const now = [light.turn, ...light.sky, ...light.sunLight, light.base, heading.floor && S].map((v) => Number(v).toPrecision(4)).join();
            if (now === lit) return;
            lit = now;
            c.globalCompositeOperation = "copy";
            const place = at(box.left - PAD, box.top - PAD, heading.floor);
            scene.gild(cut, { ...light, letters: { ...place, uScale: scale, uBase: light.base, uShade: box.small ? 0.24 : 0.10 } }, (from, x, y) => {
                const w = Math.min(from.width, cut.w - x), h = Math.min(from.height, cut.h - y);
                c.drawImage(from, 0, 0, w, h, x, y, w, h);
                c.globalCompositeOperation = "source-over";
            });
            c.globalCompositeOperation = "destination-in";
            c.drawImage(clip, 0, 0);
        },
        drop() {
            if (cut) scene.dropLetters(cut);
            cut = null;
            canvas.remove();
            node.classList.remove("gilded");
        },
    };
    return heading;
}
