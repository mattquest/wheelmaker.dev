// Draws the hall and its window. Owns every WebGL object; knows nothing about the page.
import { SCREEN, linked, program, target } from "./gl.js?v=16";
import { FLOATS, PANE_ATTRIBUTES, PANE_FRAGMENT, PANE_VERTEX, pack } from "./glass.js?v=16";
import { AROUND, PIECE } from "./flight.js?v=16";
import { DESK, buildHall } from "./hall.js?v=16";
import { SPAN, shaders } from "./shaders.js?v=16";

const TABLE_W = 512, TABLE_H = 256, SHADOW = 2048, STONE_MAP = 1024, BAKE_W = 512, MOTES = 700;

export async function createScene(gl, HALL, detail) {
    const S = shaders(HALL);
    gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
    const hall = buildHall(HALL, detail), bakeH = Math.ceil(hall.count / BAKE_W);
    const P = {
        pane: program(gl, PANE_VERTEX, PANE_FRAGMENT, PANE_ATTRIBUTES),
        stoneMap: program(gl, S.STONE_VERTEX, S.STONE_FRAGMENT, ["aSeat", "aForm"]),
        skyhole: program(gl, SCREEN, S.SKYHOLE),
        lamp: program(gl, SCREEN, S.LAMP),
        averages: program(gl, SCREEN, S.AVERAGES),
        table: program(gl, SCREEN, S.TABLE),
        shafts: program(gl, SCREEN, S.SHAFTS),
        tile: program(gl, SCREEN, S.TILE),
        bake: program(gl, S.BAKE_VERTEX(BAKE_W, bakeH), S.BAKE_FRAGMENT, ["aPos", "aNormal", "aSurface"]),
        shadow: program(gl, S.SHADOW_VERTEX, S.SHADOW_FRAGMENT, ["aPos"]),
        hall: program(gl, S.HALL_VERTEX, S.HALL_FRAGMENT, ["aPos", "aNormal", "aSurface", "aWindow", "aRest"]),
        wheel: program(gl, S.WHEEL_VERTEX, S.WHEEL_FRAGMENT),
        piece: program(gl, S.PIECE_VERTEX, S.PIECE_FRAGMENT, S.PIECE_ATTRIBUTES),
        guest: program(gl, S.GUEST_VERTEX, S.GUEST_FRAGMENT),
        guestShadow: program(gl, S.GUEST_SHADOW_VERTEX, S.GUEST_SHADOW_FRAGMENT),
        candle: program(gl, S.CANDLE_VERTEX, S.CANDLE_FRAGMENT, ["aStand", "aShape"]),
        dust: program(gl, S.DUST_VERTEX, S.DUST_FRAGMENT),
        gild: program(gl, SCREEN, S.GILD),
        down: program(gl, SCREEN, S.DOWN),
        up: program(gl, SCREEN, S.UP),
        finish: program(gl, SCREEN, S.FINISH),
    };
    await linked(gl, Object.values(P));

    const HDR = gl.RGBA16F, blank = gl.createVertexArray();
    const screen = (t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null); gl.viewport(0, 0, t ? t.w : size.w, t ? t.h : size.h); };
    const size = { w: 1, h: 1 };
    let unit = 0;
    function use(p, values = {}) {
        gl.useProgram(p.id);
        unit = 0;
        for (const [name, v] of Object.entries(values)) set(p, name, v);
    }
    /** Sends a value by its shape: texture, number, or 2 to 4 numbers. */
    function set(p, name, v) {
        const at = p.u[name] ?? p.u[`${name}[0]`];
        if (at === undefined) return;
        if (v.tex || v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex ?? v); gl.uniform1i(at, unit++); }
        else if (typeof v === "number") (name === "uPass" || name === "uFirst" ? gl.uniform1i(at, v) : gl.uniform1f(at, v));
        else if (v instanceof Float32Array) gl.uniform4fv(at, v);
        else gl[`uniform${v.length}fv`](at, v);
    }
    const fill = () => { gl.bindVertexArray(blank); gl.drawArrays(gl.TRIANGLES, 0, 3); };

    // ---- Stone: mesh, one tile of surface, and the light each vertex can receive.
    const mesh = gl.createVertexArray();
    gl.bindVertexArray(mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, hall.vertices, gl.STATIC_DRAW);
    [0, 1, 2].forEach((i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, hall.indices, gl.STATIC_DRAW);
    /** Draws the hall. The window wall stays put; the rest may be slid along, a bay at a time, to make the nave endless. The desk goes where the one who sits at it is, if anywhere. */
    function stone(p, slide, seat) {
        gl.bindVertexArray(mesh);
        const { front, behind, desk, indices } = hall, part = (from, to) => gl.drawElements(gl.TRIANGLES, to - from, gl.UNSIGNED_INT, from * 4);
        set(p, "uMove", [0, 0, slide]);
        part(0, front);
        part(behind, desk);
        set(p, "uMove", [0, 0, 0]);
        part(front, behind);
        if (!seat) return;
        set(p, "uMove", seat.move);
        part(desk, indices.length);
    }

    const tile = target(gl, 512, 512, gl.RGBA8, { mips: true, wrap: gl.REPEAT });
    use(P.tile, { uR: [512, 512] });
    screen(tile);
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
    for (const t of [bakeA, bakeB]) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }

    // ---- The window picture and what is worked out from it.
    let win = null;
    const lamp = target(gl, 512, 512, HDR, { mips: true }), stoneMap = target(gl, STONE_MAP, STONE_MAP, HDR), averages = target(gl, 8, 1, HDR);
    let sums = target(gl, TABLE_W, TABLE_H, HDR), spare = target(gl, TABLE_W, TABLE_H, HDR);
    const shadow = { tex: gl.createTexture(), fbo: gl.createFramebuffer(), w: SHADOW, h: SHADOW };
    gl.bindTexture(gl.TEXTURE_2D, shadow.tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadow.tex, 0);

    /** A buffer holding `vecs` groups of four numbers per copy, for drawing many copies of one square. */
    function copies(vecs) {
        const array = gl.createVertexArray(), buffer = gl.createBuffer();
        gl.bindVertexArray(array);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        for (let i = 0; i < vecs; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, vecs * 16, i * 16); gl.vertexAttribDivisor(i, 1); }
        return { array, buffer };
    }
    const names = gl.createTexture(), { array: paneArray, buffer: paneData } = copies(FLOATS / 4), gainData = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, gainData);
    gl.enableVertexAttribArray(PANE_ATTRIBUTES.length - 1);
    gl.vertexAttribPointer(PANE_ATTRIBUTES.length - 1, 1, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(PANE_ATTRIBUTES.length - 1, 1);
    let paneCount = 0;

    // ---- The one who is interviewed: a picture of them sitting quietly, and one of them talking.
    const plates = { quiet: gl.createTexture(), film: gl.createTexture() };
    /** Takes the next frame of either: a film, or a still picture. */
    function setPlate(name, frame) {
        gl.bindTexture(gl.TEXTURE_2D, plates[name]);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, frame);
        gl.generateMipmap(gl.TEXTURE_2D);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    for (const name in plates) setPlate(name, new ImageData(2, 1));          // nobody is there yet

    // ---- Things in the air and on the ledge.
    const pieces = { ...copies(PIECE / 4), outline: gl.createTexture(), count: 0 };
    const candles = copies(2), stands = HALL.candles.flatMap(({ many, stand }, g) => Array.from({ length: many }, (_, i) => {
        // Some burned low, some fresh, no two groups alike. Each is placed from the middle of its group.
        const chance = (k) => { const v = Math.sin(g * 41.3 + i * 17.7 + k * 73.1) * 4375.85; return v - Math.floor(v); }, along = i - (many - 1) / 2;
        if (stand) return [along * 0.105 + 0.03 * chance(2), 0, 0.42 * (chance(3) - 0.5), stand + 0.36 * chance(5), 0.07 + 0.20 * chance(1), 0.015 + 0.004 * chance(4), g * 7 + i, g];
        return [along * 0.15 + 0.07 * (chance(2) - 0.5), HALL.ledge, 0.16 * (chance(3) - 0.5), 0, 0.09 + 0.36 * chance(1) ** 1.4, 0.019 + 0.010 * chance(4), g * 7 + i, g];
    })).sort((a, b) => a[2] - b[2]);
    gl.bindBuffer(gl.ARRAY_BUFFER, candles.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(stands.flat()), gl.STATIC_DRAW);

    /** Hands over the glass still in the air this frame; `outline` only when the shapes have changed. */
    function setPieces(data, count, outline) {
        pieces.count = count;
        if (outline) {
            gl.bindTexture(gl.TEXTURE_2D, pieces.outline);
            gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, AROUND, outline.length / AROUND, 0, gl.RED, gl.UNSIGNED_BYTE, outline);
            for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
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
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    /** Takes a finished design and cuts the stone for it. Panes appear once paint() gives them light. */
    function setWindow(panes) {
        paneCount = panes.length;
        gl.bindBuffer(gl.ARRAY_BUFFER, paneData);
        gl.bufferData(gl.ARRAY_BUFFER, pack(panes), gl.DYNAMIC_DRAW);
        screen(stoneMap);
        gl.clearColor(0.2, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendEquation(gl.MIN);
        use(P.stoneMap, { uSpan: SPAN });
        gl.bindVertexArray(paneArray);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, paneCount);
        gl.blendEquation(gl.FUNC_ADD);
        gl.disable(gl.BLEND);
    }
    /** Before there is a design there is only a round hole in the wall. */
    function clearWindow() {
        paneCount = 0;
        screen(stoneMap);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
    }

    /** How many pixels across the window picture is. Says whether that changed, for then it has to be painted again. */
    function sharpen(side) {
        if (win?.w === side) return false;
        if (win) { gl.deleteTexture(win.tex); gl.deleteFramebuffer(win.fbo); }
        win = target(gl, side, side, gl.SRGB8_ALPHA8, { mips: true });
        return true;
    }
    /** Draws the window picture. `gains` is how brightly each pane lets light through; 0 means its seat is still empty. */
    function paint(grow, gains, turn) {
        screen(win);
        use(P.skyhole, { uStoneMap: stoneMap, uR: [win.w, win.h], uGrow: grow });
        fill();
        gl.bindBuffer(gl.ARRAY_BUFFER, gainData);
        gl.bufferData(gl.ARRAY_BUFFER, gains, gl.DYNAMIC_DRAW);
        use(P.pane, { uSpan: SPAN, uPx: 2 * SPAN / win.w, uNames: names, uTurned: turn });
        gl.bindVertexArray(paneArray);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, paneCount);
        gl.bindTexture(gl.TEXTURE_2D, win.tex);
        gl.generateMipmap(gl.TEXTURE_2D);
        screen(lamp);
        use(P.lamp, { uWin: win, uR: [lamp.w, lamp.h], uWinSize: win.w });
        fill();
        gl.bindTexture(gl.TEXTURE_2D, lamp.tex);
        gl.generateMipmap(gl.TEXTURE_2D);
    }

    // ---- Buffers that follow the size of the canvas.
    let scene = null, solid = null, depth = null, shafts = null, bloom = [];
    function resize(w, h, samples = 4) {
        for (const t of [scene, shafts, ...bloom]) if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }
        if (solid) { gl.deleteFramebuffer(solid.fbo); gl.deleteRenderbuffer(solid.color); gl.deleteRenderbuffer(depth); }
        Object.assign(size, { w, h });
        scene = target(gl, w, h, HDR);
        const most = Math.min(samples, gl.getInternalformatParameter(gl.RENDERBUFFER, HDR, gl.SAMPLES)?.[0] ?? 0);
        solid = { fbo: gl.createFramebuffer(), color: gl.createRenderbuffer(), w, h };
        depth = gl.createRenderbuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, solid.fbo);
        gl.bindRenderbuffer(gl.RENDERBUFFER, solid.color);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, most, HDR, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, solid.color);
        gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, most, gl.DEPTH_COMPONENT24, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
        if (!gl.isContextLost() && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
            if (samples) return void resize(w, h, 0);
            throw new Error("This graphics card cannot hold the picture.");
        }
        shafts = target(gl, Math.ceil(w / 2), Math.ceil(h / 2), HDR);
        bloom = Array.from({ length: 6 }, (_, i) => target(gl, Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)), HDR));
    }

    let before = null;           // the view of the last picture
    function draw(s) {
        const { camera: c, sun } = s, slide = -(s.walked % HALL.bay), winSize = win.w, turn = [Math.cos(s.turn), Math.sin(s.turn)];
        const view = { uCam: c.at, uRight: c.right, uUp: c.up, uForward: c.forward, uLens: c.lens, uPixel: 2 * c.lens[1] / size.h };
        const beam = { uWin: win, uLamp: lamp, uCam: c.at, uSun: sun, uTurn: turn, uWinSize: winSize, uSky: s.sky, uSkyRaw: s.air };
        before ??= view;
        const last = { uCam0: before.uCam, uRight0: before.uRight, uUp0: before.uUp, uForward0: before.uForward, uLens0: before.uLens };
        const [mx, my, mz] = s.seat?.move ?? [0, -99, 0], desk = [HALL.seat.x + mx, HALL.seat.top / 2 + my, HALL.seat.z + DESK.front - DESK.deep + mz];
        gl.disable(gl.DEPTH_TEST);

        screen(averages);
        use(P.averages, { ...beam, uZones: [7, 14, 24, 0] });
        fill();

        gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.fbo);
        gl.viewport(0, 0, SHADOW, SHADOW);
        gl.enable(gl.DEPTH_TEST);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        use(P.shadow, { uSun: sun });
        stone(P.shadow, slide, s.seat);
        if (s.seat?.there) {
            use(P.guestShadow, { uSun: sun, uSeat: s.seat.at, uQuiet: plates.quiet });
            gl.bindVertexArray(blank);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        gl.disable(gl.DEPTH_TEST);

        // Shaft sums, seen from this camera under this sun.
        const ex = (c.at[0] - sun[0] * c.at[2] / sun[2]) / HALL.glass, ey = (c.at[1] - sun[1] * c.at[2] / sun[2] - HALL.windowY) / HALL.glass, D = Math.hypot(ex, ey);
        const wedge = D > 1.01 ? [Math.atan2(-ey, -ex), Math.asin(1 / D) * 1.02] : [0, Math.PI], reach = [Math.max(D - 1, 0), D + 1];
        const table = { ...beam, uR: [TABLE_W, TABLE_H], uWedge: wedge, uReach: reach };
        for (let pass = 0; pass <= 8; pass++) {
            screen(spare);
            use(P.table, { ...table, uSums: sums, uPass: pass });
            fill();
            [sums, spare] = [spare, sums];
        }

        gl.bindFramebuffer(gl.FRAMEBUFFER, solid.fbo);
        gl.viewport(0, 0, solid.w, solid.h);
        gl.enable(gl.DEPTH_TEST);
        gl.clearColor(0, 0, 0, 100);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const light = { uAverages: averages, uTile: tile, uShadow: shadow, uSunLight: s.sunLight, uCandles: s.candles, uFlames: s.flames, uTime: s.time, uStars: s.stars };
        use(P.hall, { ...view, ...beam, ...light, ...last, uBefore: scene, uSoftly: bloom[0], uDesk: desk, uWalked: s.walked, uSlabs: s.slabs });
        stone(P.hall, slide, s.seat);
        use(P.wheel, { ...view, ...beam, ...light, uStoneMap: stoneMap, uGrow: s.grow });
        gl.bindVertexArray(blank);
        gl.depthMask(false);     // glass settles into its opening behind the face of the stone bars
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        // See-through things, over the stone. The picture's alpha stays the distance to the stone behind.
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        if (s.seat?.there) {
            use(P.guest, { ...view, ...beam, uQuiet: plates.quiet, uFilm: plates.film, uTalks: s.seat.talks, uThere: s.seat.there, uSeat: s.seat.at, uFront: s.front, uFlicker: s.flicker, uSunLight: s.sunLight, uSolid: 0 });
            gl.bindVertexArray(blank);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            // The beams end at them, and glass that hangs behind them is hidden.
            gl.disable(gl.BLEND);
            gl.colorMask(false, false, false, true);
            gl.depthMask(true);
            set(P.guest, "uSolid", 1);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            gl.colorMask(true, true, true, true);
            gl.depthMask(false);
            gl.enable(gl.BLEND);
        }
        use(P.candle, { ...view, ...light });
        set(P.candle, "uSky", s.sky);
        gl.bindVertexArray(candles.array);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, stands.length);
        use(P.dust, { ...view, ...beam, ...light });
        gl.bindVertexArray(blank);
        gl.drawArrays(gl.POINTS, 0, MOTES);
        if (pieces.count) {
            use(P.piece, { ...view, ...beam, ...light, uOutline: pieces.outline, uNames: names, uTurned: s.turn });
            gl.bindVertexArray(pieces.array);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pieces.count);
        }
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        gl.disable(gl.DEPTH_TEST);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, solid.fbo);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.fbo);
        gl.blitFramebuffer(0, 0, scene.w, scene.h, 0, 0, scene.w, scene.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);

        screen(shafts);
        use(P.shafts, { ...view, ...beam, uR: [shafts.w, shafts.h], uWedge: wedge, uReach: reach, uSums: sums, uScene: scene, uTime: s.time, uSunLight: s.sunLight, uVeil: s.veil });
        fill();

        let from = scene;
        bloom.forEach((b, i) => { screen(b); use(P.down, { uS: from, uR: [b.w, b.h], uFirst: i ? 0 : 1 }); fill(); from = b; });
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        for (let i = bloom.length - 1; i > 1; i--) { screen(bloom[i - 1]); use(P.up, { uS: bloom[i], uR: [bloom[i - 1].w, bloom[i - 1].h] }); fill(); }
        gl.disable(gl.BLEND);

        screen(null);
        use(P.finish, { ...view, ...last, uShutter: s.shutter ?? 0, uScene: scene, uShafts: shafts, uNear: bloom[0], uBloom: bloom[1], uR: [size.w, size.h], uExposure: s.exposure, uSoft: s.soft ?? [0, 0] });
        fill();
        before = view;
    }
    /** Keeps one heading's letters, as distances from their edges. */
    function setLetters(deep, w, h) {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.FLOAT, deep);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        return { tex, w, h };
    }
    const dropLetters = ({ tex }) => gl.deleteTexture(tex);
    /**
     * Lights gilded letters in the same light as the hall. They are drawn in the corner of the canvas, a tile at a time
     * if they are larger than it is, and `copy(canvas, x, y)` takes each tile away before the hall is drawn over it.
     */
    function gild(letters, s, copy) {
        gl.disable(gl.DEPTH_TEST);
        screen(null);
        use(P.gild, { uWin: win, uLamp: lamp, uShadow: shadow, uTurn: [Math.cos(s.turn), Math.sin(s.turn)], uWinSize: win.w, uSky: s.sky, uSkyRaw: s.air, uSun: s.sun, uSunLight: s.sunLight, uLetters: letters, uSize: [letters.w, letters.h], ...s.letters });
        for (let y = 0; y < letters.h; y += size.h) for (let x = 0; x < letters.w; x += size.w) {
            const deep = Math.min(size.h, letters.h - y);
            set(P.gild, "uFrom", [x, y + size.h]);
            gl.enable(gl.SCISSOR_TEST);                 // only where the letters are
            gl.scissor(0, size.h - deep, Math.min(size.w, letters.w - x), deep);
            fill();
            gl.disable(gl.SCISSOR_TEST);
            copy(gl.canvas, x, y);
        }
    }
    return { setLetters, dropLetters, gild, setNames, setPlate, clearWindow, setWindow, setPieces, sharpen, paint, resize, draw };
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
/** A camera at `at` looking along `forward`; `lens` is half-width, half-height and shift at distance 1. */
export function look(at, forward, lens, up = [0, 1, 0]) {
    const f = unit(forward), right = unit(cross(f, up));
    return { at, forward: f, right, up: cross(right, f), lens };
}
