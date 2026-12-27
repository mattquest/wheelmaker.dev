// Draws the hall and its window. Owns every WebGL object; knows nothing about the page.
import { SCREEN, linked, program, target } from "./gl.js?v=20";
import { SLAB_ATTRIBUTES, SLAB_FRAGMENT, SLAB_VERTEX, SPAN, WINDOW } from "./glass.js?v=20";
import { SLAB } from "./design.js?v=20";
import { AROUND, PIECE } from "./flight.js?v=20";
import { DESK, LAMP } from "./desk.js?v=20";
import { HALL, buildHall } from "./hall.js?v=20";
import { SHADERS as S } from "./shaders.js?v=20";

const TABLE_W = 512, TABLE_H = 256, SHADOW = [2048, 1024], KEY = 1024, BAKE_W = 512, MOTES = 700;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
/** The light for the interview: over the viewer's left shoulder. */
const FROM = unit([-0.62, 0.58, 0.72]), ACROSS = unit(cross([0, 1, 0], FROM));

export async function createScene(gl, detail) {
    gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
    const hall = buildHall(HALL, detail), bakeH = Math.ceil(hall.count / BAKE_W), STONE = ["aPos", "aNormal", "aSurface", "aWindow", "aRest"];
    const P = {
        slab: program(gl, SLAB_VERTEX, SLAB_FRAGMENT, SLAB_ATTRIBUTES),
        window: program(gl, SCREEN, WINDOW),
        lamp: program(gl, SCREEN, S.LAMP),
        averages: program(gl, SCREEN, S.AVERAGES),
        table: program(gl, SCREEN, S.TABLE),
        shafts: program(gl, SCREEN, S.SHAFTS),
        tile: program(gl, SCREEN, S.TILE),
        bake: program(gl, S.BAKE_VERTEX(BAKE_W, bakeH), S.BAKE_FRAGMENT, STONE.slice(0, 3)),
        shadow: program(gl, S.SHADOW_VERTEX, S.SHADOW_FRAGMENT, STONE.slice(0, 1)),
        key: program(gl, S.KEY_VERTEX, S.SHADOW_FRAGMENT, STONE.slice(0, 1)),
        hall: program(gl, S.HALL_VERTEX, S.HALL_FRAGMENT, STONE),
        desk: program(gl, S.HALL_VERTEX, S.DESK_FRAGMENT, STONE),
        water: program(gl, S.WATER_VERTEX, S.WATER_FRAGMENT),
        wheel: program(gl, S.WHEEL_VERTEX, S.WHEEL_FRAGMENT),
        piece: program(gl, S.PIECE_VERTEX, S.PIECE_FRAGMENT, S.PIECE_ATTRIBUTES),
        guest: program(gl, S.GUEST_VERTEX, S.GUEST_FRAGMENT),
        guestShadow: program(gl, S.GUEST_SHADOW_VERTEX, S.GUEST_SHADOW_FRAGMENT),
        guestKey: program(gl, S.GUEST_KEY_VERTEX, S.GUEST_SHADOW_FRAGMENT),
        candle: program(gl, S.CANDLE_VERTEX, S.CANDLE_FRAGMENT, ["aStand", "aShape"]),
        dust: program(gl, S.DUST_VERTEX, S.DUST_FRAGMENT),
        blur: program(gl, SCREEN, S.BLUR),
        focus: program(gl, SCREEN, S.FOCUS),
        down: program(gl, SCREEN, S.DOWN),
        up: program(gl, SCREEN, S.UP),
        finish: program(gl, SCREEN, S.FINISH),
    };
    await linked(gl, Object.values(P));

    const HDR = gl.RGBA16F, blank = gl.createVertexArray(), size = { w: 1, h: 1 };
    const onto = (t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null); gl.viewport(0, 0, t ? t.w : size.w, t ? t.h : size.h); };
    /** Gives the memory of a picture back. It is let go of first: after a framebuffer that was deleted while it was still bound, Chrome may never draw into the next one. */
    function give(t) {
        if (!t) return;
        onto(null);
        for (const tex of [t.tex, t.edge]) if (tex) gl.deleteTexture(tex);
        for (const buffer of [t.color, t.depth]) if (buffer) gl.deleteRenderbuffer(buffer);
        gl.deleteFramebuffer(t.fbo);
    }
    let unitAt = 0;
    function use(p, ...values) {
        gl.useProgram(p.id);
        unitAt = 0;
        for (const some of values) for (const name in some) set(p, name, some[name]);
    }
    /** Sends a value by its shape: texture, number, 2 to 4 numbers, or a whole list of them. */
    function set(p, name, v) {
        const at = p.u[name] ?? p.u[`${name}[0]`];
        if (at === undefined || v === undefined) return;
        if (v.tex || v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unitAt); gl.bindTexture(gl.TEXTURE_2D, v.tex ?? v); gl.uniform1i(at, unitAt++); }
        else if (typeof v === "number") (name === "uPass" || name === "uFirst" ? gl.uniform1i(at, v) : gl.uniform1f(at, v));
        else if (v instanceof Float32Array) (name === "uGains" ? gl.uniform1fv(at, v) : gl.uniform4fv(at, v));
        else gl[`uniform${v.length}fv`](at, v);
    }
    const fill = () => { gl.bindVertexArray(blank); gl.drawArrays(gl.TRIANGLES, 0, 3); }, square = (n = 0) => (n ? gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n) : gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4));
    const settings = (all) => { for (const [k, v] of all) gl.texParameteri(gl.TEXTURE_2D, k, v); }, EDGES = [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]];
    /** A picture of how far away things are, for casting shadows. */
    function depths(w, h) {
        const t = { tex: gl.createTexture(), fbo: gl.createFramebuffer(), w, h };
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
        settings([[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], ...EDGES]);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t.tex, 0);
        return t;
    }

    // ---- Stone: mesh, one tile of surface, and the light each vertex can receive.
    const mesh = gl.createVertexArray();
    gl.bindVertexArray(mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, hall.vertices, gl.STATIC_DRAW);
    [0, 1, 2].forEach((i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, hall.indices, gl.STATIC_DRAW);
    /** Draws the hall. The window wall stays put; the rest may be slid along, a bay at a time, to make the nave endless. */
    function stone(p, slide) {
        gl.bindVertexArray(mesh);
        const { front, behind, desk } = hall, part = (from, to) => gl.drawElements(gl.TRIANGLES, to - from, gl.UNSIGNED_INT, from * 4);
        set(p, "uMove", [0, 0, slide]);
        part(0, front);
        part(behind, desk);
        set(p, "uMove", [0, 0, 0]);
        part(front, behind);
    }
    /** Draws the desk. */
    function desk(p) {
        gl.bindVertexArray(mesh);
        set(p, "uMove", [0, 0, 0]);
        gl.drawElements(gl.TRIANGLES, hall.indices.length - hall.desk, gl.UNSIGNED_INT, hall.desk * 4);
    }

    const tile = target(gl, 512, 512, gl.RGBA8, { mips: true, wrap: gl.REPEAT });
    use(P.tile, { uR: [512, 512] });
    onto(tile);
    fill();
    gl.bindTexture(gl.TEXTURE_2D, tile.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    const anisotropic = gl.getExtension("EXT_texture_filter_anisotropic");
    if (anisotropic) gl.texParameterf(gl.TEXTURE_2D, anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(16, gl.getParameter(anisotropic.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));

    const bakeA = target(gl, BAKE_W, bakeH, gl.RGBA8), bakeB = target(gl, BAKE_W, bakeH, gl.RGBA8);
    gl.bindFramebuffer(gl.FRAMEBUFFER, bakeA.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, bakeB.tex, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.viewport(0, 0, BAKE_W, bakeH);
    use(P.bake);
    gl.bindVertexArray(mesh);
    // In handfuls, so that a slow card can draw the rest of the screen in between.
    for (let i = 0; i < hall.count; i += 16384) { gl.drawArrays(gl.POINTS, i, Math.min(16384, hall.count - i)); gl.flush(); }
    [0, 1].forEach((k) => {
        // Copied inside the graphics card, so nothing waits for the pixels to come back.
        const bytes = gl.createBuffer();
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, bytes);
        gl.bufferData(gl.PIXEL_PACK_BUFFER, BAKE_W * bakeH * 4, gl.STATIC_COPY);
        gl.readBuffer(gl.COLOR_ATTACHMENT0 + k);
        gl.readPixels(0, 0, BAKE_W, bakeH, gl.RGBA, gl.UNSIGNED_BYTE, 0);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        gl.bindBuffer(gl.ARRAY_BUFFER, bytes);
        gl.enableVertexAttribArray(3 + k);
        gl.vertexAttribPointer(3 + k, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    });
    [bakeA, bakeB].forEach(give);

    // ---- The stepping stones, cut to the page.
    const steps = { array: gl.createVertexArray(), vertices: gl.createBuffer(), indices: gl.createBuffer(), count: 0 };
    gl.bindVertexArray(steps.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, steps.vertices);
    [0, 1, 2].forEach((i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, steps.indices);
    function setSteps({ vertices, indices }) {
        gl.bindVertexArray(steps.array);
        gl.bindBuffer(gl.ARRAY_BUFFER, steps.vertices);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
        steps.count = indices.length;
    }

    /** Draws them where the page has been scrolled to, once they are on their way up. */
    function stepping(p, { rise, walked }) {
        if (!steps.count || rise <= 0) return;
        gl.bindVertexArray(steps.array);
        set(p, "uMove", [0, p === P.shadow ? Math.min(0, 0.56 * (rise - 1)) : 0, -walked]);        // their shadows come with the last of them
        set(p, "uRise", rise);
        gl.drawElements(gl.TRIANGLES, steps.count, gl.UNSIGNED_INT, 0);
    }

    // ---- The window picture and what is worked out from it.
    let win = null, still = null;
    const lamp = target(gl, 512, 512, HDR, { mips: true }), averages = target(gl, 8, 1, HDR), shadow = depths(...SHADOW), key = depths(KEY, KEY);
    let sums = target(gl, TABLE_W, TABLE_H, HDR), spare = target(gl, TABLE_W, TABLE_H, HDR);

    /** A buffer holding `vecs` groups of four numbers per copy, for drawing many copies of one square. */
    function copies(vecs) {
        const array = gl.createVertexArray(), buffer = gl.createBuffer();
        gl.bindVertexArray(array);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        for (let i = 0; i < vecs; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, vecs * 16, i * 16); gl.vertexAttribDivisor(i, 1); }
        return { array, buffer };
    }
    const names = gl.createTexture(), slabs = { ...copies(SLAB / 4), count: 0 };

    // ---- The one who is interviewed: a picture of them sitting quietly, and one of them talking.
    const plates = { quiet: gl.createTexture(), film: gl.createTexture() };
    let sat = 0;                 // how many pictures of them there have been. The key light's shadows wait for the first real one
    /** Takes the next frame of either: a film, or a still picture. */
    function setPlate(name, frame) {
        gl.bindTexture(gl.TEXTURE_2D, plates[name]);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, frame);
        gl.generateMipmap(gl.TEXTURE_2D);
        settings([[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], ...EDGES]);
        if (name === "quiet") sat++;
    }
    for (const name in plates) setPlate(name, new ImageData(2, 1));          // nobody is there yet

    // ---- Things in the air and on the water.
    const pieces = { ...copies(PIECE / 4), outline: gl.createTexture(), count: 0 }, candles = { ...copies(2), count: 0 };
    /** Sets candles afloat: groups of `many`, scattered over `wide` meters. */
    function setCandles(groups) {
        const all = groups.flatMap(({ many, wide }, g) => Array.from({ length: many }, (_, i) => {
            // Some burned low, some fresh, no two groups alike. Each is placed from the middle of its group.
            const chance = (k) => { const v = Math.sin(g * 41.3 + i * 17.7 + k * 73.1) * 4375.85; return v - Math.floor(v); }, a = i * 2.4 + chance(6), r = wide * Math.sqrt((i + 0.4 * chance(3)) / many);
            return [r * Math.cos(a), 0, r * Math.sin(a) * 0.8, 0, 0.045 + 0.075 * chance(1), 0.030 + 0.014 * chance(4), g * 7 + i, g];
        })).sort((a, b) => a[2] - b[2]);
        candles.count = all.length;
        gl.bindBuffer(gl.ARRAY_BUFFER, candles.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(all.flat()), gl.STATIC_DRAW);
    }

    /** Hands over the glass still in the air this frame; `outline` only when the shapes have changed. */
    function setPieces(data, count, outline) {
        pieces.count = count;
        if (outline) {
            gl.bindTexture(gl.TEXTURE_2D, pieces.outline);
            gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, AROUND, outline.length / AROUND, 0, gl.RED, gl.UNSIGNED_BYTE, outline);
            settings([[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]);
        }
        if (!count) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, pieces.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * PIECE), gl.DYNAMIC_DRAW);
    }

    /** The months' names, drawn once from the page's own font: one row each, December first. */
    function setNames(canvas) {
        gl.bindTexture(gl.TEXTURE_2D, names);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);        // keeps the letters' soft edges
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, canvas);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.generateMipmap(gl.TEXTURE_2D);
        settings([[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], ...EDGES]);
    }
    /** Takes the slabs of a finished design, or none, and sets them: painted once, all of them lit. */
    function setWindow(data = new Float32Array(0)) {
        slabs.count = data.length / SLAB;
        gl.bindBuffer(gl.ARRAY_BUFFER, slabs.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        glaze();
    }
    function glaze() {
        if (!still) return;
        onto(still);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        use(P.slab, { uPx: 2 * SPAN * HALL.glass / still.w });
        gl.bindVertexArray(slabs.array);
        if (slabs.count) square(slabs.count);
    }
    /** How many pixels across the pictures of the window are. Says whether that changed, for then they have to be painted again. */
    function sharpen(side) {
        if (win?.w === side) return false;
        [win, still].forEach(give);
        win = target(gl, side, side, gl.SRGB8_ALPHA8, { mips: true });
        still = target(gl, side, side, gl.RGBA8);
        still.edge = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, still.edge);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, side, side);
        settings([[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], ...EDGES]);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, still.edge, 0);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        glaze();
        return true;
    }
    /** Lights the window. `gains` is how brightly each field lets light through; 0 means its seat is still empty. */
    function paint(gains, turn) {
        onto(win);
        use(P.window, { uGlass: still.tex, uEdge: still.edge, uR: [win.w, win.h], uTurn: [Math.cos(turn), Math.sin(turn)], uGains: gains });
        fill();
        gl.bindTexture(gl.TEXTURE_2D, win.tex);
        gl.generateMipmap(gl.TEXTURE_2D);
        onto(lamp);
        use(P.lamp, { uWin: win, uR: [lamp.w, lamp.h], uWinSize: win.w });
        fill();
        gl.bindTexture(gl.TEXTURE_2D, lamp.tex);
        gl.generateMipmap(gl.TEXTURE_2D);
    }

    // ---- Buffers that follow the size of the canvas.
    let scene = null, solid = null, mirror = null, shafts = null, lens = null, echo = null, echoes = false, bloom = [];
    function resize(w, h, samples = 4) {
        [scene, solid, shafts, mirror, lens, echo, ...bloom].forEach(give);
        lens = echo = null;
        echoes = false;
        Object.assign(size, { w, h });
        scene = target(gl, w, h, HDR);
        const most = Math.min(samples, gl.getInternalformatParameter(gl.RENDERBUFFER, HDR, gl.SAMPLES)?.[0] ?? 0);
        solid = { fbo: gl.createFramebuffer(), color: gl.createRenderbuffer(), depth: gl.createRenderbuffer(), w, h };
        gl.bindFramebuffer(gl.FRAMEBUFFER, solid.fbo);
        gl.bindRenderbuffer(gl.RENDERBUFFER, solid.color);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, most, HDR, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, solid.color);
        gl.bindRenderbuffer(gl.RENDERBUFFER, solid.depth);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, most, gl.DEPTH_COMPONENT24, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, solid.depth);
        if (!gl.isContextLost() && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
            if (samples) return void resize(w, h, 0);
            throw new Error("This graphics card cannot hold the picture.");
        }
        // What the water mirrors is always a little blurred, so half the size will do.
        mirror = target(gl, Math.ceil(w / 2), Math.ceil(h / 2), HDR);
        mirror.depth = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, mirror.depth);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, mirror.w, mirror.h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mirror.depth);
        shafts = target(gl, Math.ceil(w / 2), Math.ceil(h / 2), HDR);
        bloom = Array.from({ length: 6 }, (_, i) => target(gl, Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)), HDR));
    }

    /** Whoever is interviewed. `apart` lays them over a picture in which everything behind them is out of focus already. */
    function guest(s, view, beam, apart) {
        const { seat } = s;
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        use(P.guest, view, beam, { uQuiet: plates.quiet, uFilm: plates.film, uScene: scene, uApart: Number(apart), uTalks: seat.talks, uThere: seat.there, uSeat: seat.at, uFront: s.front, uSunLight: s.sunLight, uSolid: 0 });
        gl.bindVertexArray(blank);
        square();
        // The beams end at them, and glass that hangs behind them is hidden.
        gl.disable(gl.BLEND);
        gl.colorMask(false, false, false, true);
        gl.depthMask(true);
        set(P.guest, "uSolid", 1);
        square();
        gl.colorMask(true, true, true, true);
        gl.depthMask(false);
        gl.enable(gl.BLEND);
    }
    /**
     * Everything that stands above the water, seen from `view`, into whatever is being drawn on. The picture's alpha is how far away things are.
     * `over` is drawn after the solid things and before what can be seen through.
     */
    function things(s, view, beam, light, slide, over) {
        const { seat } = s;
        gl.enable(gl.DEPTH_TEST);
        gl.clearColor(0, 0, 0, 100);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if (seat) {
            use(P.desk, view, beam, light, KEYED, { uKeyShadow: key, uLit: s.lamp, uKey: s.key, uDesk: [HALL.seat.x, DESK.high / 2, MIDDLE], uLampAt: [HALL.seat.x + LAMP.x, DESK.high + LAMP.light, MIDDLE + LAMP.z], uQuiet: plates.quiet, uSeat: seat.at, uThere: seat.there });
            desk(P.desk);
        }
        use(P.hall, view, beam, light, { uAbove: s.above });
        stone(P.hall, slide);
        over?.hall();
        use(P.wheel, view, beam, light, { uNames: names, uGilt: s.gilt, uAnswer: s.answer, uSwing: s.swing, uFocus: s.focus ?? 0 });
        gl.bindVertexArray(blank);
        gl.depthMask(false);     // glass settles into its opening behind the face of the iron
        square();
        gl.depthMask(true);
        over?.water();

        gl.depthMask(false);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        if (seat?.there && !over?.apart) guest(s, view, beam, false);
        if (candles.count && s.flames.some((f) => f > 0.01)) {
            use(P.candle, view, light, { uSky: s.sky });
            gl.bindVertexArray(candles.array);
            square(candles.count);
        }
        over?.air();
        if (pieces.count) {
            use(P.piece, view, beam, light, { uOutline: pieces.outline, uGlass: still.tex, uEdge: still.edge, uClear: over?.apart ? s.soft[0] + 2.5 : 0 });
            gl.bindVertexArray(pieces.array);
            square(pieces.count);
        }
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        gl.disable(gl.DEPTH_TEST);
    }
    const MIDDLE = HALL.seat.z + DESK.behind + DESK.deep, KEYED = { uKeyFrom: FROM, uKeyRight: ACROSS, uKeyUp: cross(FROM, ACROSS), uKeyAt: [HALL.seat.x, 0.62, HALL.seat.z + 0.42, 1.15] };        // the middle of the desk, and the round space that the key light's shadows cover

    let slid = 0, keyShown = 0;           // how far the water had gone by in the last picture, and how many pictures of the guest there were when the key light's shadows were last drawn
    function draw(s) {
        const { camera: c, was = c, sun, seat, flow = s.walked, fresh = 1 } = s, slide = -(s.walked % HALL.bay), turn = [Math.cos(s.turn), Math.sin(s.turn)];
        const view = { uCam: c.at, uRight: c.right, uUp: c.up, uForward: c.forward, uLens: c.lens, uPixel: 2 * c.lens[1] / size.h };
        const beam = { uWin: win, uLamp: lamp, uSun: sun, uTurn: turn, uWinSize: win.w, uSky: s.sky, uSkyRaw: s.air };
        gl.disable(gl.DEPTH_TEST);

        onto(averages);
        use(P.averages, view, beam, { uZones: [7, 14, 24, 0] });
        fill();

        // Shadows: of everything, along the sun, and of the desk and whoever sits at it, from the key light. Those last only change with the picture.
        gl.enable(gl.DEPTH_TEST);
        onto(shadow);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        use(P.shadow, { uSun: sun });
        stone(P.shadow, slide);
        stepping(P.shadow, s);
        if (seat) desk(P.shadow);
        if (seat?.there) {
            use(P.guestShadow, { uSun: sun, uSeat: seat.at, uQuiet: plates.quiet });
            gl.bindVertexArray(blank);
            square();
            if (keyShown < Math.min(sat, 2)) {
                keyShown = sat;
                onto(key);
                gl.clear(gl.DEPTH_BUFFER_BIT);
                use(P.key, KEYED);
                desk(P.key);
                use(P.guestKey, KEYED, { uSeat: seat.at, uQuiet: plates.quiet });
                gl.bindVertexArray(blank);
                square();
            }
        }
        gl.disable(gl.DEPTH_TEST);

        // The sums for the beams, seen from this camera under this sun.
        const ex = (c.at[0] - sun[0] * c.at[2] / sun[2]) / HALL.glass, ey = (c.at[1] - sun[1] * c.at[2] / sun[2]) / HALL.glass, D = Math.hypot(ex, ey);
        const wedge = D > 1.01 ? [Math.atan2(-ey, -ex), Math.asin(1 / D) * 1.02] : [0, Math.PI], reach = [Math.max(D - 1, 0), D + 1];
        for (let pass = 0; pass <= 8; pass++) {
            onto(spare);
            use(P.table, view, beam, { uR: [TABLE_W, TABLE_H], uWedge: wedge, uReach: reach, uSums: sums, uPass: pass });
            fill();
            [sums, spare] = [spare, sums];
        }

        const light = { uAverages: averages, uTile: tile, uShadow: shadow, uSunLight: s.sunLight, uCandles: s.candles, uFlames: s.flames, uTime: s.time, uStars: s.stars, uFill: s.fill };
        // Water shows what a viewer would see who stood on their head under the floor.
        if (s.calm > 0) {
            const flip = ([x, y, z]) => [x, -y, z];
            onto(mirror);
            things(s, { ...view, uCam: flip(c.at), uRight: flip(c.right), uUp: flip(c.up), uForward: flip(c.forward), uPixel: view.uPixel * 2 }, beam, light, slide);
        }
        const { soft = [0, 0] } = s, apart = Boolean(seat?.there) && soft[1] > 0.4;
        onto(solid);
        things(s, view, beam, light, slide, {
            apart,
            hall() {
                stepping(P.hall, s);
            },
            water() {
                use(P.water, view, beam, light, { uMirror: mirror, uR: [size.w, size.h], uWalked: flow, uCalm: s.calm, uAbove: s.above, uLensed: Number(apart) });
                gl.bindVertexArray(blank);
                square();
            },
            air() {
                use(P.dust, view, beam, light, { uClear: apart ? soft[0] : 0 });       // no speck drifts before someone's face
                gl.bindVertexArray(blank);
                gl.drawArrays(gl.POINTS, 0, MOTES);
            },
        });
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, solid.fbo);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.fbo);
        gl.blitFramebuffer(0, 0, scene.w, scene.h, 0, 0, scene.w, scene.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);

        // The lens of the interview blurs what lies behind the desk. Whoever sits at it is added after that, so their outline stays clean.
        let taken = scene;
        if (apart) {
            onto(shafts);
            use(P.blur, { uScene: scene, uR: [shafts.w, shafts.h], uSoft: soft });
            fill();
            onto(taken = lens ??= target(gl, size.w, size.h, HDR));
            use(P.focus, { uScene: scene, uBlurred: shafts, uR: [size.w, size.h], uSoft: soft });
            fill();
            guest(s, view, beam, true);
            gl.disable(gl.BLEND);
            gl.depthMask(true);
        } else if (lens) {
            give(lens);
            lens = null;
        }

        onto(shafts);
        use(P.shafts, view, beam, { uR: [shafts.w, shafts.h], uWedge: wedge, uReach: reach, uSums: sums, uScene: taken, uTime: s.time, uSunLight: s.sunLight, uVeil: s.veil, uBeam: s.beam });
        fill();

        let from = taken;
        bloom.forEach((b, i) => { onto(b); use(P.down, { uS: from, uR: [b.w, b.h], uFirst: i ? 0 : 1 }); fill(); from = b; });
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        for (let i = bloom.length - 1; i > 1; i--) { onto(bloom[i - 1]); use(P.up, { uS: bloom[i], uR: [bloom[i - 1].w, bloom[i - 1].h] }); fill(); }
        gl.disable(gl.BLEND);

        // In a flight only so much of a picture is `fresh`. The rest is light that lingers from the ones before, as it does in the eye, or so much glass going by would flicker.
        const lingers = fresh < 1;
        onto(lingers ? (echo ??= target(gl, size.w, size.h, gl.RGBA8)) : null);
        if (lingers && echoes) {
            gl.enable(gl.BLEND);
            gl.blendColor(0, 0, 0, fresh);
            gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
        }
        use(P.finish, view, { uCam0: was.at, uRight0: was.right, uUp0: was.up, uForward0: was.forward, uLens0: was.lens, uShutter: s.shutter ?? 0, uSlid: flow - slid, uScene: taken, uShafts: shafts, uNear: bloom[0], uBloom: bloom[1], uFar: bloom[3], uR: [size.w, size.h], uExposure: s.exposure });
        fill();
        if (lingers) {
            gl.disable(gl.BLEND);
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, echo.fbo);
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
            gl.blitFramebuffer(0, 0, size.w, size.h, 0, 0, size.w, size.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        }
        echoes = lingers;
        slid = flow;
    }
    return { setNames, setPlate, setWindow, setPieces, setSteps, setCandles, sharpen, paint, resize, draw };
}

/** A camera at `at` looking along `forward`; `lens` is half-width, half-height and shift at distance 1. */
export function look(at, forward, lens, up = [0, 1, 0]) {
    const f = unit(forward), right = unit(cross(f, up));
    return { at, forward: f, right, up: cross(right, f), lens };
}
