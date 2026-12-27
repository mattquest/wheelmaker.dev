// The canvas in the page: sizes it, keeps it in step with the scroll, and draws one frame after another.
import { HALL } from "./hall.js?v=22";
import { createScene } from "./scene.js?v=22";
import { createShow } from "./show.js?v=22";
import { carve, inscribe } from "./carving.js?v=22";
import { createGuest } from "./guest.js?v=22";
import { cutStones } from "./stones.js?v=22";
import { camera, createTour } from "./tour.js?v=22";
import { createWaves } from "./waves.js?v=22";

const NAMES = ["December", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November"];
const SPARE = 0.25;            // spare canvas above and below the screen, so a fast fling never shows its edge
const FRAME = 9, BUSY = 12;     // milliseconds of graphics work to aim for in a frame, and while the air is full of glass
const MOST = 8.6e6;            // pixels in the canvas: more would ask too much memory of a graphics card
const TURN = 1.3;              // radians a second: if the wheel turned any faster, its spokes would go by more than three times a second and flash
const HEAVE = 4;               // and how much faster it may get every second: something this heavy takes a moment to get going
const SHUTTER = 0.4;           // seconds in which the colors of the turning wheel run together, because its slabs go by much faster than its spokes
const FOCUS = 0.06;            // how far the window goes out of focus in a flight, as a share of its size: slab after slab would flash as it goes by
const LENS = 0.02;             // how wide the lens is open while glass is in the air, as a radius in meters
const FOCAL = [2, 14];         // it is in focus on the glass right before the viewer at first, then on the window: how far off, in meters
const PULL = [0.7, 1.6];       // the seconds after which the focus goes from one to the other, and how long that takes
const DOLLY = 2.6;             // meters that the viewer comes closer while the window is made, so that they feel how much glass there is between it and them
const SMEAR = 0.03;            // seconds in which the words on the stones run together in a flight
const LINGER = 0.015;          // seconds that light lingers in a flight: a wheel full of colors that goes by so fast would flicker
const MONTH = Math.PI / 6;     // radians between two months. The colors never run further than that: any further, and the wheel would turn grey
const REST = 25_000;           // milliseconds without anyone touching the page until the one at the desk holds still
const SLOW = [30, 48];         // milliseconds between two pictures when nothing moves but the water, the haze and the flames, and then when nobody has touched the page for so long
// The candles on the water: where each group floats before the window, how many there are, how far apart, and how low it burns before its line of the letter is written.
const CANDLES = [{ many: 6, wide: 0.50, low: 0.55 }, { many: 5, wide: 0.42, low: 0 }, { many: 6, wide: 0.46, low: 0.40 }, { many: 4, wide: 0.34, low: 0 }];
const AFLOAT = { wide: [[-3.0, 7.0], [2.7, 8.6], [-1.7, 10.8], [1.2, 13.2]], tall: [[-3.3, 4.6], [2.9, 5.4], [-1.5, 6.6], [1.4, 7.6]] };
const mix = (a, b, t) => a + (b - a) * t, smooth = (x) => x * x * (3 - 2 * x);

/** The months as they are written on the rim, one row each. On a phone there is only room for the beginning of each. */
function drawNames(short) {
    const canvas = document.createElement("canvas"), c = canvas.getContext("2d");
    canvas.width = 512;
    canvas.height = 768;
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.font = `400 ${short ? 60 : 50}px Newsreader`;
    if ("letterSpacing" in c) c.letterSpacing = short ? "4px" : "1.5px";
    NAMES.forEach((name, i) => c.fillText(short ? name.slice(0, 3) : name, 256, i * 64 + (short ? 51 : 46)));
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
 * `host` holds the canvas, `fonts` are those of the names on the rim, `measure()` returns where the parts of the page are, `words()` the boxes of what is written on the screen just now, `each(state)` is called after every frame, and `follow(now)` takes the page to where a flight is at that moment and returns it, if there is one. `films` are the ones of whoever is interviewed. Returns null if this browser cannot draw the hall. `failed` is called if that turns out later,
 * and `slow` if nothing here will move smoothly.
 */
export function createStage({ host, fonts, measure, words, films, each, follow, slow, failed }) {
    let lesson = null;
    /** Which step of the lesson is showing, how far along the way to it things are, and how much of what it lights is lit. */
    const reading = (now = performance.now()) => lesson && { from: lesson.from, to: lesson.to, t: still ? 1 : Math.min(1, (now - lesson.since) / 1500), s: still ? 1 : Math.min(1, (now - lesson.since) / 3200) };
    let canvas, gl, scene = null, tour, show = null, page, worker = null, busy = false, heard = [], seed = 0;
    let width = 0, height = 0, sharp = 1, ratio = 1, spare = 0, touched = 0, raf = 0, last = 0, losses = 0, lostAt = -Infinity, still = false, dirty = true, quietSince = 0, seenAt = -1, drawn = 0, density = 0, swapping = false, named = null, laid = "", carved = "";
    const guest = createGuest({ host, ...films }), water = createWaves(1);
    let heading = 0, turned = 0, was = 0, rate = 0, swing = 0, lit = [0, 0, 0, 0], flames = [0, 0, 0, 0], night = 1, glow = 0, speed = 0, rush = 0, flight = null, way = null, stood = null, skipped = 0, back = 0, came = 0, gone = 0, began = 0, calm = 0, busiest = 0, weak = false;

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
        scene = named = null;
        laid = carved = "";
    }
    /** Builds the hall while the page goes about its business, then opens the show, or its end if that has been `seen`. */
    async function build(seen = false) {
        try {
            const own = gl, made = await createScene(own, detail());
            await fonts;
            if (own.isContextLost()) return;        // given up, or begun again on another canvas, before the fonts came
            scene = made;
            scene.setCandles(CANDLES);
            guest.feed(scene, true);
            draw.style = null;
            size.done = false;
            lay();
            calibrate();
        } catch (error) {
            console.error(error);                   // a graphics driver has refused one of the shaders
            return void fail();
        }
        host.append(canvas);
        start();
        if (show.result && (seen || still)) conclude();
        else rehearse();
        raf = requestAnimationFrame(frame);
    }
    /** Straight to the finished window, and right before it. */
    function conclude() {
        show.finish();
        back = 0;
    }
    function rebuild() {
        const seen = show?.over;
        drop();
        if (hang()) build(seen);
        else fail();
    }

    const detail = () => (Math.min(innerWidth, innerHeight) < 700 ? 0.6 : 1);
    /** Fits the canvas to the page as it is now. */
    function lay() {
        if (!scene) return;
        page = measure();
        tour = createTour(page, still);
        const stones = JSON.stringify(tour.stones), short = page.tall && page.W < 700;
        if (laid !== stones) {
            scene.setSteps(cutStones(tour.stones, detail()));
            scene.setWords(inscribe(page.stones, MOST, gl.getParameter(gl.MAX_TEXTURE_SIZE)), [Math.min, Math.min, Math.max, Math.max].map((edge, i) => edge(...tour.stones.map((s) => s[i]))));
        }
        if (named !== short) scene.setNames(drawNames(short));
        const name = page.name.lines.join("\n");
        if (carved !== name) scene.setName(carve(page.name.lines));
        carved = name;
        laid = stones;
        named = short;
        spare = Math.round(page.L * SPARE);
        height = Math.min(page.L + 2 * spare, page.H);
        width = page.W;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        if (scene.sharpen(fineness())) show?.repaint();
        size();
    }
    /** Pixels across the picture of the window: enough for the closest look at it. */
    const fineness = () => (tour.wheel(tour.close).r * 2 * Math.min(devicePixelRatio, 2) > 880 ? 2048 : 1024);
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
    /** How long this graphics card takes for a frame, in milliseconds. The first one does not count: with it, everything gets ready. */
    function time(S = 0) {
        const pixel = new Uint8Array(4), once = () => { const t = performance.now(); draw(0, S); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); return performance.now() - t; };
        once();
        return Math.min(once(), once());
    }
    /** Times one real frame and picks the sharpest picture the graphics card can keep up with: sharper than a coarse screen, so that thin lead and small letters come out smooth. */
    function calibrate() {
        density = devicePixelRatio;
        const most = Math.min(Math.max(density, 1.5), 2), at = (value) => { sharp = value; size(); return time(); };
        const roughest = at(0.6);
        if (roughest < 70) sharp = Math.max(0.6, Math.min(most, Math.sqrt(FRAME / Math.max(at(1), 0.5))));
        else if (!still) slow();
        size();
        calm = busiest = sharp;
        weak = roughest >= 70;
    }
    /** Draws the opening before anyone sees it, as it begins and as it goes on, so that nothing has to be got ready on the way. So much glass takes longer to draw than the finished window, so the picture may have to be less sharp until it is in place. */
    function rehearse() {
        if (weak) return;
        const from = back, first = time(began);
        back = 0;
        const later = time(began);
        back = from;
        busiest = Math.max(0.6, Math.min(calm, ratio * Math.sqrt(BUSY / Math.max(first, later))));
    }

    /** Where someone stands who watches the glass in the air, and the words on their screen, which it has to keep clear of. */
    function room() {
        const { at, lens } = whereabouts(Math.max(0, scrollY)).pose;
        return { at, lens, back: back * (1 - came), W: page.W, L: page.L, words: words() };
    }
    function start() {
        swapping = false;
        const { down, glued } = whereabouts(began = Math.max(0, scrollY));
        back = still || down || glued ? 0 : DOLLY;
        came = gone = 0;
        show = createShow(scene, seed, room, water);
        water.stir(still ? 0.15 : 1);
        for (const message of heard) show.hear(message);
        dirty = true;
    }
    /** Starts the script that trains the networks. It is kept on, so that another window needs nothing more from the server. */
    function hire() {
        const hand = new Worker(new URL("./worker.js?v=22", import.meta.url), { type: "module" });
        hand.onmessage = ({ data }) => {
            heard.push(data);
            if (!swapping) show?.hear(data);
            if (!data.done) return;
            busy = false;
            if (still && !swapping && show) conclude();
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
    function light({ dusk, sun, beside, down }, l, time, near = 0) {
        const day = l.day, away = 1 - dusk, bright = day * away, S = 22 * l.sun * (0.12 + 0.88 * day) * (1 + 1.8 * l.flare) * away ** 2 * mix(1, 1.6, down);
        // Whoever is interviewed is lit for the camera, and the window behind them is turned down a little so that it lets them be seen.
        const sky = (mix(0.16 + 0.34 * l.sun + 0.80 * day, 0.17, dusk) + glow * 0.5) * (1 + 0.45 * l.flare) * mix(1, 0.30, near) * (1 - 2.4 * (Math.sqrt(down) - down)), blue = dusk * 0.8;
        const exposure = mix(mix(2.2, 0.9, day), 1.7, dusk), faced = near * mix(0.66, 1.22, day) / exposure;
        const candles = new Float32Array(16);
        AFLOAT[page.tall ? "tall" : "wide"].forEach(([x, z], i) => {
            const flicker = still ? 1 : 0.88 + 0.24 * Math.sin(time * 9 + i * 7) * Math.sin(time * 5.3 + i);
            candles.set([x, 0.30, z, 0.42 * flames[i] * flicker], i * 4);
        });
        return {
            sun, candles, flames, turn: turned, swing, lamp: still ? 1 : 1 + 0.03 * Math.sin(time * 9) * Math.sin(time * 5.3),
            sunLight: [S, S * 0.95, S * 0.86], sky: [sky * mix(1, 0.80, blue), sky * mix(1, 0.92, blue), sky * mix(1, 1.22, blue)],
            air: [0.030 + 0.11 * l.sun, 0.046 + 0.10 * l.sun, 0.085 + 0.09 * l.sun], stars: Math.max(0, 1 - 3 * l.sun), fill: [0.0015, 0.0015, 0.0020],
            front: [0.020 + faced, 0.018 + 0.93 * faced, 0.016 + 0.84 * faced], key: [2.2, 2.09, 1.94].map((v) => v * Math.max(0.24 * bright, faced)),       // by day a trace of it, so that the carving on the desk is not lost
            veil: 0.02 + 0.30 * (1 - day), beam: 0.0035 * mix(1, 2.2, Math.sin(Math.PI * down)) * (1 + 0.8 * l.flare), above: down * mix(0.35, 1, bright), calm: page.tall ? mix(1, 0.30, beside) : 1,
            gilt: mix(mix(0.02, 0.05, day), mix(0.34, 0.10, dusk), beside), answer: show?.lit ?? -1,
            exposure, carving: tour.carving, waves: water.list, high: [1.5, 1.36, 1.18].map((v) => v * bright),
        };
    }
    /** Where the viewer is: where the page has been scrolled to, or on the way of a flight. */
    const whereabouts = (S) => (flight ? way : tour.at)(S);
    function draw(dt, S, time = 0) {
        // During the interview the viewer is not where the page is, but before the one who gives it.
        const place = { ...(guest.here ? { ...tour.at(0), ...tour.interview(guest.at, guest.near) } : whereabouts(S)) }, { seat } = place;
        // While the window is made they come closer. Whoever goes somewhere else in the meantime has soon caught up.
        const [X, Y, Z] = place.pose.at, eye = [X, Y, Z + back * (1 - came) * (1 - smooth(gone))], pose = place.pose = { ...place.pose, at: eye };
        // Whoever is called upon has the hall to themselves: what hangs between them and the viewer clears away, and at last not even a speck drifts before their face.
        const desk = guest.here ? eye[2] - seat.at[2] + 1 : 0, clear = guest.here ? mix(eye[2], -3, smooth(Math.min(1, guest.near / 0.35))) : Infinity;
        const l = show ? show.step(dt, { turn: turned, eye, clear, reading: guest.here && guest.asked ? { at: guest.window } : reading(), still }) : { sun: 1, day: 1, flare: 0 };
        const near = back ? (1 - smooth(Math.min(1, Math.max(0, (show?.age ?? 0) - PULL[0]) / PULL[1]))) * (1 - smooth(gone)) : 0, focal = mix(1 / FOCAL[1], 1 / FOCAL[0], near);
        // On the floor the canvas is part of the page, so stones and words cannot slip. Elsewhere it stays with the screen.
        // In a flight it does so as well, for then page and picture are moved in one step.
        const glued = place.glued && !flight, lead = Math.max(-1, Math.min(1, speed / 1500)) * 0.8;
        let y = glued ? Math.max(0, Math.min(page.H - height, S - spare * (1 - lead))) : S - spare;
        if (glued) y = Math.round(y * ratio) / ratio;
        const style = `${glued ? "absolute" : "fixed"} ${glued ? y : y - S}`;
        if (style !== draw.style) {
            draw.style = style;
            canvas.style.position = glued ? "absolute" : "fixed";
            canvas.style.transform = `translate3d(0,${glued ? y : -spare}px,0)`;
        }
        // While the air is full of glass, no more of the canvas is drawn than the screen shows, and a little around that for the lens to blur.
        const rim = 0.05 * page.L, seen = glued || flight || !show || show.whole ? [0, 1] : [Math.max(0, 1 - (spare + page.L + rim) / height), Math.min(1, 1 - (spare - rim) / height)];
        // The pose is for the screen; the canvas is taller, so its lens reaches further.
        const onCanvas = ({ lens: [hx, hy, sx, sy], ...rest }) => camera({ ...rest, lens: [hx, hy * height / page.L, sx, sy + hy * (1 - height / page.L - 2 * (y - S) / page.L)] });
        const lights = light(place, l, time, guest.here ? guest.near : 0);
        lights.exposure *= night * guest.curtain;
        const hurry = Math.max(rush, guest.rush);
        size.empty = false;
        skipped += HALL.bay * Math.round((place.walked - (stood ?? place).walked) / HALL.bay);          // flights leave out whole bays, and the water must not show it
        // Whatever comes up through the water shakes it.
        if (dt && !still) water.stir(0.4 * Math.abs(place.rise - (stood ?? place).rise) / Math.sqrt(dt));
        water.step(still ? 0 : dt);
        scene.draw({ ...lights, seen, camera: onCanvas(pose), was: onCanvas((stood ?? place).pose), time, walked: place.walked, flow: place.walked - skipped, rise: place.rise, shutter: rush, smear: rush && dt ? SMEAR / dt : 0, focus: FOCUS * hurry, focal: [LENS, 1 / focal], haze: LENS * (focal - 1 / FOCAL[1]), fresh: hurry ? 1 - Math.exp(-dt / LINGER / hurry) : 1, seat: seat && { ...seat, talks: guest.talks }, clear: desk * smooth(Math.max(0, 2 * guest.near - 1)), soft: [desk, guest.here ? guest.near * page.L * ratio * 0.0125 : 0] });
        stood = place;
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
        show.whole ? calm = sharp : busiest = sharp;
        size();
    }

    function frame(now) {
        raf = requestAnimationFrame(frame);
        const next = follow(now);
        if (next && next !== flight) way = tour.way(next.from, next.to, flight && { way, to: flight.to });
        flight = next;
        const gap = last ? now - last : 16, dt = Math.min(0.05, gap / 1000), S = Math.max(0, scrollY), ease = (rate) => 1 - Math.exp(-dt * rate);
        last = now;
        if (devicePixelRatio !== density) {                      // the page was enlarged, or moved to another screen
            lay();
            calibrate();
        }
        const by = S - Math.max(0, seenAt);
        rush = flight && !guest.here ? flight.rush(now) : 0;
        speed = flight ? flight.speed(now) * 1000 : (Math.abs(by) > page.L ? 0 : speed + (by / Math.max(gap, 1) * 1000 - speed) * 0.5);          // a jump is not a speed
        if (swapping) {
            night = Math.max(0, night - dt / 0.25);
            if (!night) {
                heading = turned = 0;
                start();
                if (still && show.result) conclude();
            }
        } else night += (1 - night) * ease(2.5);
        const spot = whereabouts(S);
        guest.step(dt, Boolean(spot.home));
        came += (show.progress - came) * ease(2.2);
        if (gone || flight || guest.here || Math.abs(S - began) > 2) gone = Math.min(1, gone + dt / 0.8);
        const moving = guest.busy || S !== seenAt || (lesson && now - lesson.since < 3400) || Math.abs(heading - turned) > 1e-4 || !show.over || glow > 0.01 || night < 0.99 || draw.glowing || dirty;
        if (moving) quietSince = now;
        seenAt = S;
        if (still && !show.result) return;                       // nothing half-made is shown when things should hold still
        const due = show.whole ? calm : Math.min(calm, busiest);
        if (due !== sharp) {
            sharp = due;
            size();
        }
        const quiet = now - Math.max(quietSince, touched);
        guest.wait(still || page.tall || !show.over || quiet > REST || !spot.seat);
        if (still ? !dirty && quiet > 400 : quiet > 2000 && now - drawn < SLOW[Number(quiet > REST)]) return;
        if (!still && now - quietSince < 2000) adapt(gap);

        const left = heading - turned;
        turned += Math.abs(left) < 1e-4 || still ? left : Math.sign(left) * Math.min(Math.abs(left) * ease(5.5), Math.min(TURN, rate + HEAVE * dt) * dt);
        rate = dt ? Math.abs(turned - was) / dt : 0;            // by itself or by hand
        was = turned;
        swing = still ? 0 : swing + (Math.min(rate * SHUTTER, MONTH) - swing) * ease(14);
        // As the light goes two groups of candles are lit, and burn low. They flare up, and the others are lit, as the letter is filled in.
        // The draft of a flight presses the flames down.
        CANDLES.forEach(({ low }, i) => { flames[i] += (Math.max(0, spot.dusk * 1.6 - 0.6) * (low + (1 - low) * lit[i]) * (1 - 0.9 * rush) - flames[i]) * (still ? 1 : ease(3 + 5 * rush)); });
        glow *= Math.exp(-dt / 1.6);
        dirty = false;
        guest.feed(scene);
        const { place, l } = draw(Math.min(0.05, (now - (drawn || last)) / 1000), S, still ? 0 : now / 1000);
        drawn = now;
        draw.glowing = l.glowing;
        each({ S, place, show, still, day: l.day, wheel: guest.here ? null : tour.wheel(place.pose), guest: guest.here || !guest.seen ? null : tour.person(place), near: guest.near, rest: tour.wheel(tour.close), turned, speed });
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
        rest(value) { still = value; lay(); if (still && show?.result) conclude(); dirty = true; },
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
            const D = 24, k = HALL.glass * 1.22 / D;
            scene.draw({ ...light({ dusk: 0, sun: tour.at(0).sun, beside: 0.6, down: 0 }, { sun: 1, day: 1, flare: 0 }, 0), calm: 1, swing: 0, camera: camera({ at: [0, 1.2, D + 0.12], down: 0, lens: [k, k, 0, -1.2 / D] }), time: 0, walked: 0, rise: 0, seat: null });
            const sheet = Object.assign(document.createElement("canvas"), { width: side, height: side }), c = sheet.getContext("2d"), inset = side * 0.03;
            c.drawImage(canvas, 0, 0);
            c.fillStyle = "#e6ddd3";
            c.font = `500 ${Math.round(side / 62)}px "Instrument Sans"`;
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
