// The canvas in the page: sizes it, keeps it in step with the scroll, and draws one frame after another.
import { hallFor } from "./hall.js?v=17";
import { createScene } from "./scene.js?v=17";
import { createGilding } from "./gild.js?v=17";
import { createShow } from "./show.js?v=17";
import { createGuest } from "./guest.js?v=17";
import { camera, createTour } from "./tour.js?v=17";

const NAMES = ["December", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November"];
const SPARE = 0.25;            // spare canvas above and below the screen, so a fast fling never shows its edge
const FRAME = 9;               // milliseconds of graphics work to aim for in a frame
const MOST = 8.6e6;            // pixels in the canvas: more would ask too much memory of a graphics card
const TURN = 1.3;              // radians a second: if the wheel turned any faster, the panes going by would flash more than three times a second
const REST = 25_000;           // milliseconds without anyone touching the page until even the candles hold still
const mix = (a, b, t) => a + (b - a) * t;

/** The months in the page's own blackletter, one row each. */
function drawNames() {
    const canvas = document.createElement("canvas"), c = canvas.getContext("2d");
    canvas.width = 512;
    canvas.height = 1440;
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.font = '108px "Manufacturing Consent"';
    NAMES.forEach((name, i) => c.fillText(name, 256, i * 120 + 90));
    return canvas;
}

/** Whether this browser can hold bright light in a picture and has a graphics card to draw it. Everything here depends on both. */
function capable(gl) {
    if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return false;
    // Without a card the processor would do all the drawing, and hold up the page for ten seconds before there is anything to see.
    const name = String(gl.getParameter(gl.RENDERER)), masked = /webkit/i.test(name) && gl.getExtension("WEBGL_debug_renderer_info");
    if (/swiftshader|llvmpipe|softpipe|basic render/i.test(masked ? gl.getParameter(masked.UNMASKED_RENDERER_WEBGL) : name)) return false;
    const texture = gl.createTexture(), buffer = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, 4, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(buffer);
    gl.deleteTexture(texture);
    return ok;
}

/**
 * `host` holds the canvas, `headings` are the words to carve and gild once their `fonts` are there, `measure()` returns where the parts of the page are, and `each(state)`
 * is called after every frame. `films` are the ones of whoever is interviewed. Returns null if this browser cannot draw the hall. `failed` is called if that turns out later,
 * and `slow` if nothing here will move smoothly.
 */
export function createStage({ host, headings, fonts, measure, films, each, slow, failed }) {
    let lesson = null;
    /** Which step of the lesson is showing, how far along the way to it things are, and how much of what it lights is lit. */
    const reading = (now = performance.now()) => lesson && { from: lesson.from, to: lesson.to, t: still ? 1 : Math.min(1, (now - lesson.since) / 1500), s: still ? 1 : Math.min(1, (now - lesson.since) / 3200) };
    let gilt = [], canvas, gl, scene = null, hall, tour, show = null, page, worker = null, busy = false, heard = [], seed = 0;
    let width = 0, height = 0, sharp = 1, ratio = 1, spare = 0, touched = 0, raf = 0, last = 0, losses = 0, lostAt = -Infinity, still = false, dirty = true, quietSince = 0, seenAt = -1, odd = false, density = 0, swapping = false;
    const guest = createGuest({ host, ...films });
    let heading = 0, turned = 0, lit = [0, 0, 0, 0], flames = [0, 0, 0, 0], night = 1, glow = 0, speed = 0;

    /** Takes up a new canvas. False if this browser cannot draw the hall on it. */
    function hang() {
        canvas = document.createElement("canvas");
        gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
        if (!capable(gl)) return false;
        canvas.addEventListener("webglcontextlost", lost);
        return true;
    }
    /** Lets go of the canvas and of everything on the graphics card. If a hall was still being built there, it never gets finished. */
    function drop() {
        cancelAnimationFrame(raf);
        canvas.removeEventListener("webglcontextlost", lost);
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
        canvas.remove();
        for (const g of gilt) g.drop();
        gilt = [];
        scene = null;
    }
    /** Builds the hall while the page goes about its business, then opens the show, or its end if that has been `seen`. */
    async function build(seen = false) {
        try {
            page = measure();
            hall = hallFor(page.tall);
            const own = gl, made = await createScene(own, hall, page.W < 700 ? 0.6 : 1);
            await fonts;
            if (own.isContextLost()) return;        // given up, or begun again on another canvas, before the fonts came
            scene = made;
            scene.setNames(drawNames());
            guest.feed(scene, true);
            gilt = headings.map((node) => createGilding(node, scene));
            draw.style = null;
            size.done = false;
            lay();
            if (scene !== made) return;             // the phone was turned around meanwhile, so another one is being built
            calibrate();
        } catch (error) {
            console.error(error);                   // a graphics driver has refused one of the shaders
            return void fail();
        }
        host.append(canvas);
        start();
        if (show.result && (seen || still)) show.finish();
        raf = requestAnimationFrame(frame);
    }
    function rebuild() {
        const seen = show?.over;
        drop();
        if (hang()) build(seen);
        else fail();
    }

    /** Fits the canvas to the page as it is now. */
    function lay() {
        if (!scene) return;
        page = measure();
        if (hallFor(page.tall).windowY !== hall.windowY) return void rebuild();      // the phone was turned around
        tour = createTour(hall, page, still);
        spare = Math.round(page.L * SPARE);
        height = Math.min(page.L + 2 * spare, page.H);
        width = page.W;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        for (const g of gilt) g.lay(Math.min(devicePixelRatio, 2));
        if (scene.sharpen(fineness())) show?.repaint();
        size();
    }
    /** Pixels across the picture of the window: enough for the closest look at it. */
    const fineness = () => (Math.max(page.W, page.L) * devicePixelRatio > 1700 ? 2048 : 1024);
    function size() {
        ratio = Math.min(sharp, Math.sqrt(MOST / (width * height)));
        const w = Math.round(width * ratio), h = Math.round(height * ratio);
        if (canvas.width !== w || canvas.height !== h || !size.done) {
            canvas.width = w;
            canvas.height = h;
            scene.resize(w, h, ratio < 1.25 ? 4 : 2);
            size.done = size.empty = true;
        }
        dirty = true;
    }
    /** Times one real frame on this graphics card and picks the sharpest picture it can keep up with. */
    function calibrate() {
        density = devicePixelRatio;
        const most = Math.min(density, 2), pixel = new Uint8Array(4);
        const once = () => { const t = performance.now(); draw(0, 0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); return performance.now() - t; };
        const time = (at) => { sharp = at; size(); once(); return Math.min(once(), once()); };
        const roughest = time(0.6);
        if (roughest < 70) sharp = Math.max(0.6, Math.min(most, Math.sqrt(FRAME / Math.max(time(1), 0.5))));
        else if (!still) slow();
        size();
    }

    /** Pieces of glass keep out of the way of the words. */
    function clear(x, y, z) {
        const { at, lens } = tour.first, d = at[2] - z, tall = page.tall;
        const sx = ((x - at[0]) / d - lens[2]) / lens[0], sy = ((y - at[1]) / d - lens[3]) / lens[1];
        if (d < 2.4) return 0;
        if (Math.abs(sx) > 1.05 || Math.abs(sy) > 1.05) return 0.15;
        return tall ? (sy < -0.1 ? 0.06 : 1) : (sx < -0.22 ? 0.04 : 1);
    }
    function start() {
        swapping = false;
        show = createShow(scene, hall, seed, clear);
        for (const message of heard) show.hear(message);
        dirty = true;
    }
    /** Starts the script that trains the networks. It is kept on, so that another window needs nothing more from the server. */
    function hire() {
        const hand = new Worker(new URL("./worker.js?v=17", import.meta.url), { type: "module" });
        hand.onmessage = ({ data }) => {
            heard.push(data);
            if (!swapping) show?.hear(data);
            if (!data.done) return;
            busy = false;
            if (still && !swapping) show?.finish();
            dirty = true;
        };
        hand.onerror = fail;
        return hand;
    }
    /** Trains a new network and makes its window. If there is one already, night falls on it first. */
    function grow(number) {
        if (busy) worker.terminate();
        if (busy || !worker) worker = hire();
        busy = true;
        seed = number;
        heard = [];
        swapping = Boolean(show) && !still;
        if (scene && !swapping) start();
        worker.postMessage({ seed });
    }

    /** Gives up on the hall for good. */
    function fail() {
        worker?.terminate();
        drop();
        failed();
    }
    function lost(event) {
        cancelAnimationFrame(raf);
        // Phones take the graphics away from pages in the background. Come back with the same window, unless it keeps happening.
        losses = event.timeStamp - lostAt < 60_000 ? losses + 1 : 1;
        lostAt = event.timeStamp;
        if (losses > 2) return void fail();
        const again = () => { if (!document.hidden) { document.removeEventListener("visibilitychange", again); setTimeout(rebuild, 300); } };
        document.addEventListener("visibilitychange", again);
        again();
    }

    /** The light at this place in the page and this moment of the show. */
    function light(place, l, time) {
        const { dusk, passed, sun, hush, down } = place, day = l.day, away = 1 - dusk, S = 26 * l.sun * (0.15 + 0.85 * day) * (1 + 1.5 * l.flare) * away ** 2 * (1 - 0.7 * hush);
        const sky = mix(0.16 + 0.44 * l.sun + 0.7 * day, 0.40, dusk) + glow * 1.2, late = Math.max(passed * 0.6, dusk);
        const candles = new Float32Array(16);
        hall.candles.forEach(({ x, z, stand, power }, i) => {
            const flicker = still ? 1 : 0.88 + 0.24 * Math.sin(time * 9 + i * 7) * Math.sin(time * 5.3 + i);
            candles.set([x, (stand ?? hall.ledge) + 0.34, z + (stand ? place.drift : 0), power * flames[i] * flicker * mix(1, 0.4, day * away)], i * 4);
        });
        // Up in the gallery the desk is out of their reach, so one group lends it its light from beside the viewer.
        if (guest.here && place.seat.move[1]) { const [x, y, z] = place.seat.at; candles.set([x - 0.9, y + 0.3, z + 0.6, 0.09], 0); }
        const sunlit = day * away, front = mix(mix(0.40, 0.80, sunlit), mix(0.61, 0.95, sunlit), guest.near) / 2.4;       // they are lit for the camera once it is near
        return {
            sun, candles, flames, front: [1.12, 0.97, 0.80].map((v) => front * mix(v, 1, sunlit)), flicker: still ? 1 : 1 + 0.1 * Math.sin(time * 9) * Math.sin(time * 5.3),
            sunLight: [S, S * mix(0.95, 0.84, passed), S * mix(0.86, 0.60, passed)],
            sky: [sky * mix(1, 0.92, late), sky * mix(1.02, 0.86, late), sky * mix(1.06, 1.25, late)],
            air: [0.030 + 0.11 * l.sun, 0.046 + 0.10 * l.sun, 0.085 + 0.09 * l.sun].map((v) => v * mix(1, 0.4, dusk)),
            stars: Math.max(0, 1 - 3 * l.sun), veil: 0.45 - 0.42 * day,
            exposure: mix(2.4, 2.1, dusk) * mix(1, 0.72, down),           // eyes get used to the bright floor
        };
    }
    function draw(dt, S, time = 0) {
        // During the interview the viewer is not where the page is, but before the one who gives it.
        const place = guest.here ? { ...tour.at(0), ...tour.interview(guest.at, guest.near) } : tour.at(S), { pose, seat } = place, eye = pose.at;
        const l = show ? show.step(dt, { turn: turned, eye, reading: guest.here && guest.asked ? { at: guest.window } : reading(), still }) : { sun: 1, day: 1, flare: 0, grow: 1 };
        // On the floor the canvas is part of the page, so stone and words cannot slip. Elsewhere it stays with the screen.
        const lead = Math.max(-1, Math.min(1, speed / 1500)) * 0.8;
        let y = place.glued ? Math.max(0, Math.min(page.H - height, S - spare * (1 - lead))) : S - spare;
        if (place.glued) y = Math.round(y * ratio) / ratio;
        const style = `${place.glued ? "absolute" : "fixed"} ${place.glued ? y : y - S}`;
        if (style !== draw.style) {
            draw.style = style;
            canvas.style.position = place.glued ? "absolute" : "fixed";
            canvas.style.transform = `translate3d(0,${place.glued ? y : -spare}px,0)`;
        }
        // The pose is for the screen; the canvas is taller, so its lens reaches further.
        const [hx, hy, sx, sy] = pose.lens, lens = [hx, hy * height / page.L, sx, sy + hy * (1 - height / page.L - 2 * (y - S) / page.L)];
        const lights = { ...light(place, l, time), turn: turned };
        lights.exposure *= night * guest.curtain;
        // The gold is dull until the day comes, and at dusk it warms up as the candles are lit.
        lights.base = mix(0.9, 1.15, l.day) * mix(1, 0.8 + 0.06 * lit.reduce((a, b) => a + b), place.dusk);
        size.empty = false;
        if (guest.near < 1) for (const g of gilt) g.draw(lights, S, page.L, (x, y, floor) => tour.stone(x, y - S, floor, place));
        scene.draw({ ...lights, camera: camera({ ...pose, lens }), grow: l.grow, time, walked: place.walked, slabs: place.slabs, shutter: still || guest.here || place.glued || !dt ? 0 : 0.010 / dt * (1 - place.down) * Math.min(1, Math.abs(speed) / 400), seat: seat && { ...seat, talks: guest.talks }, soft: guest.here ? [(eye[2] - seat.at[2]) * 2, guest.near * page.L * ratio * 0.0031] : [0, 0] });
        return { place, l };
    }

    const gaps = [];
    let adapted = false, first = 0, skip = 1;
    /** Lowers the sharpness if frames keep arriving late. A phone saving power draws half as often whatever we do, so give up at the floor. */
    function adapt(gap) {
        if (adapted || gap > 250) return;
        gaps.push(gap);
        if (gaps.length < 45) return;
        const middle = gaps.sort((a, b) => a - b)[22];
        gaps.length = 0;
        if (skip-- > 0 || middle < 21) return;
        first ||= middle;
        if (ratio > 0.6) sharp = Math.max(0.6, ratio * 0.8);
        else {
            if (middle > first * 0.9) sharp = 0.9;
            adapted = true;
        }
        size();
    }

    function frame(now) {
        raf = requestAnimationFrame(frame);
        const gap = last ? now - last : 16, dt = Math.min(0.05, gap / 1000), S = Math.max(0, scrollY), ease = (rate) => 1 - Math.exp(-dt * rate);
        last = now;
        if (devicePixelRatio !== density) {                      // the page was enlarged, or moved to another screen
            lay();
            if (!scene) return;                                  // and is a tall one now, with a hall of its own to come
            calibrate();
        }
        const by = S - Math.max(0, seenAt);
        speed = Math.abs(by) > page.L ? 0 : speed + (by / Math.max(gap, 1) * 1000 - speed) * 0.5;          // a jump is not a speed
        if (swapping) {
            night = Math.max(0, night - dt / 0.25);
            if (!night) {
                heading = turned = 0;
                start();
                if (still && show.result) show.finish();
            }
        } else night += (1 - night) * ease(2.5);
        const spot = tour.at(S);
        guest.step(dt, Boolean(spot.home), page.tall);
        const moving = guest.busy || S !== seenAt || (lesson && now - lesson.since < 3400) || Math.abs(heading - turned) > 1e-4 || !show.over || glow > 0.01 || night < 0.99 || draw.glowing || dirty;
        if (moving) quietSince = now;
        seenAt = S;
        if (still && !show.result) return;                       // nothing half-made is shown when things should hold still
        const quiet = now - Math.max(quietSince, touched);
        guest.wait(still || page.tall || !show.over || quiet > REST || !spot.seat);
        if (still ? !dirty && quiet > 400 : quiet > REST || (quiet > 2000 && (odd = !odd))) return;       // at rest, every other frame is enough
        if (!still && now - quietSince < 2000) adapt(gap);

        const left = heading - turned;
        turned = Math.abs(left) < 1e-4 || still ? heading : turned + Math.sign(left) * Math.min(Math.abs(left) * ease(5.5), TURN * dt);
        // Some burn low all day. They flare up, and the others are lit, as the letter is filled in.
        hall.candles.forEach(({ low }, i) => { flames[i] += (low + (1 - low) * lit[i] * spot.dusk - flames[i]) * (still ? 1 : ease(3)); });
        glow *= Math.exp(-dt / 1.6);
        dirty = false;
        guest.feed(scene);
        const { place, l } = draw(dt, S, still ? 0 : now / 1000);
        draw.glowing = l.glowing;
        if (show.over && !draw.glowing) gilt.find((g) => !g.ready)?.cut();         // the others are cut one at a time, before anyone gets there
        each({ S, place, show, still, day: l.day, wheel: guest.here ? null : tour.wheel(place.pose), guest: guest.here || !guest.seen ? null : tour.person(place), near: guest.near, rest: tour.wheel(tour.first), turned, speed });
    }

    document.addEventListener("visibilitychange", () => (last = 0));
    for (const type of ["pointermove", "pointerdown", "keydown"]) addEventListener(type, () => (touched = performance.now()), { passive: true });
    if (!hang()) return null;
    build();

    return {
        grow,
        get show() { return show; },
        get seed() { return seed; },
        /** Whether the window this number stands for is known yet. */
        get ready() { return Boolean(scene && !swapping && show.result); },
        get turn() { return turned; },
        /** Whether the wheel has come to rest. */
        get settled() { return Math.abs(heading - turned) < 0.015; },
        /** Turns the wheel. Whole notches keep a month at the top. */
        turnTo(angle, atOnce = false) { heading = angle; if (atOnce) turned = angle; dirty = true; },
        /** Shows one step of the lesson, or the whole window again without one. */
        teach(step) { lesson = step ? { from: lesson?.to ?? "whole", to: step, since: performance.now() } : null; dirty = true; },
        /** Singles out one pane of the window, or none at -1. */
        point(i, dim) { show?.point(i, dim); dirty = true; },
        /** Four candles for the contact form, each 0 to 1. */
        candles(values) { lit = values; dirty = true; },
        glow() { glow = 1; dirty = true; },
        /** Whether the interview can be given here in the hall. */
        get hosts() { return Boolean(scene && show && !still && guest.seen); },
        /** Brings the viewer to the one who is interviewed, or back to where they were. */
        interview(on) { guest.call(on); dirty = true; },
        /** Holds everything still: no flights, no flicker, no floating glass. */
        rest(value) { still = value; lay(); if (still && show?.result) show.finish(); dirty = true; },
        /** The page has changed shape. A canvas of a new size is empty, so it is drawn again before anyone sees it. */
        lay() {
            lay();
            if (scene && size.empty && canvas.isConnected) draw(0, Math.max(0, scrollY), still ? 0 : last / 1000);
        },
        /** A picture of the finished window alone, `side` pixels square, with its number and where to find it. */
        picture(side) {
            const before = [canvas.width, canvas.height];
            canvas.width = canvas.height = side;
            scene.resize(side, side);
            scene.sharpen(side);
            show.complete(turned);
            const D = 13, k = hall.glass * 1.06 / D;
            scene.draw({ ...light({ dusk: 0, passed: 0, hush: 0, down: 0, drift: 0, sun: tour.at(0).sun }, { sun: 0, day: 1, flare: 0 }, 0), camera: camera({ at: [0, hall.windowY, D + 0.12], down: 0, lens: [k, k, 0, 0] }), turn: turned, grow: 1, time: 0, walked: 0, slabs: new Float32Array(20), seat: null });
            const sheet = Object.assign(document.createElement("canvas"), { width: side, height: side }), c = sheet.getContext("2d"), inset = side * 0.03;
            c.drawImage(canvas, 0, 0);
            c.fillStyle = "#e3b95c";
            c.font = `${Math.round(side / 36)}px "Manufacturing Consent"`;
            c.fillText(`Window ${seed.toLocaleString("en-US")}`, inset, side - inset);
            c.textAlign = "right";
            c.fillText("wheelmaker.dev", side - inset, side - inset);
            [canvas.width, canvas.height] = before;
            scene.resize(...before, ratio < 1.25 ? 4 : 2);
            scene.sharpen(fineness());
            draw(0, Math.max(0, scrollY));
            return new Promise((done) => sheet.toBlob(done, "image/jpeg", 0.93));
        },
    };
}
