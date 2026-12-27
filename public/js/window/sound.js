// The sound of the hall, nothing recorded. Neurons whose wave goes around the year k times sing harmonic k of a low D:
// out of tune while untrained, sliding home into a D major chord as their circles come clean.
const LOW_D = 73.416;
// Where a tenor's mouth rings for "ah" and "oo": pitch, strength, width.
const AH = [[650, 1, 128], [1080, 0.5, 144], [2780, 0.7, 320]], OO = [[350, 1, 64], [2830, 0.28, 290]];
// Each family's loudness (phones cannot play the lowest), place from left to right, pitch of its glass.
const FAMILIES = [[0.8, 0, 1], [1.15, -0.3, 1], [1, 0.35, 1.5], [0.85, -0.5, 1], [0.6, 0.15, 1.25], [0.7, 0.55, 1.5]];
// Undoes the 2.2 times that browsers secretly add to a limiter, and lets nothing out above 0.42.
const CEILING = [-0.42, -0.303, -0.152, 0, 0.152, 0.303, 0.42];

/** The harmonics of a vowel sung at pitch f. */
const vowel = (f, mouth) => Array.from({ length: 41 }, (_, h) => h &&
    mouth.reduce((sum, [at, strength, width]) => sum + strength / Math.hypot(1, (h * f - at) / width), 0.02) * h ** -1.5);

/** Wires up the hall, silent. Once only: browsers keep the memory of an old echo. */
function build(ac, sounds) {
    const bells = [];
    const node = (Kind, options, ...to) => { const made = new Kind(ac, options); to.forEach((next) => made.connect(next)); return made; };
    // Each starts at its own point of the wave, or the chord would swell and fade as one.
    const run = (...source) => { const made = node(...source); made.start(ac.currentTime + Math.random() / LOW_D); return made; };
    const gain = (value, ...to) => node(GainNode, { gain: value }, ...to);
    const wave = (imag) => new PeriodicWave(ac, { imag });
    // A little ahead: on a busy page Firefox's clock falls behind, and a late change would tick.
    const soon = () => ac.currentTime + 0.04;
    const glide = (param, value, seconds, at = soon()) => param.setTargetAtTime(value, at, seconds);

    const fader = gain(0, ac.destination);
    const limiter = node(DynamicsCompressorNode, { threshold: -12, knee: 0, ratio: 20 }, node(WaveShaperNode, { curve: CEILING }, fader));
    const echo = node(ConvolverNode, { buffer: sounds.echo }, limiter), dry = gain(0.5, limiter);
    const depth = gain(0.2, echo), swell = gain(0, dry, depth), night = gain(0, dry, gain(0.25, echo));
    // Harmonics, from 0 up, of an organ's principal pipe and its flute.
    const principal = wave([0, 1, 0.56, 0.35, 0.2, 0.14, 0.08, 0.056, 0.035, 0.022]), flute = wave([0, 1, 0.05, 0.22, 0.016, 0.045]);
    let line = gain(1, dry, echo); // bells and glass ring through this
    const cut = () => { glide(line.gain, 0, 0.04); line = gain(1, dry, echo); }; // this cuts them off

    run(AudioBufferSourceNode, { buffer: sounds.room, loop: true }, gain(0.025, limiter));
    run(AudioBufferSourceNode, { buffer: sounds.candles, loop: true }, night);
    for (const detune of [-2, 2]) run(OscillatorNode, { periodicWave: principal, detune, frequency: LOW_D }, gain(0.016, night));

    const mess = run(ConstantSourceNode); // each voice strays its own way; this calls them home
    const voices = FAMILIES.map(([, pan], i) => {
        const k = i + 1, frequency = LOW_D * k, voice = gain(0, node(StereoPannerNode, { pan }, swell)), bend = gain(1);
        const pipe = k < 4 ? principal : flute, throat = wave(vowel(frequency, k < 4 ? AH : OO));
        mess.connect(gain((60 + 360 * Math.random()) * (k % 2 ? 1 : -1), bend));
        run(OscillatorNode, { frequency: 4.6 + k * 0.13 }, gain(5, bend));
        for (const [periodicWave, detune] of [[pipe, -1.7], [pipe, 2.1], [throat, -5], [throat, 6]]) {
            const tone = run(OscillatorNode, { periodicWave, detune, frequency }, voice);
            tone.detune.automationRate = "k-rate"; // smooth enough, for a third of the work
            bend.connect(tone.detune);
        }
        return voice.gain;
    });

    /** Month m is m fifths up from D, in eight octaves at once: a place on the circle, no height. */
    function strike(m, level, at = ac.currentTime) {
        const up = 7 * m % 12 / 12, hit = gain(0, line), imag = Array(129).fill(0);
        for (let o = 0; o < 8; o++) imag[2 ** o] = Math.exp(-0.5 * ((o + up - 3.6) / 1.15) ** 2);
        bells[m] ??= wave(imag);
        for (const detune of [-1.5, 1.5]) {
            const tone = node(OscillatorNode, { periodicWave: bells[m], detune, frequency: LOW_D / 2 * 2 ** up }, hit);
            tone.start(at);
            tone.stop(at + 3.2);
        }
        glide(hit.gain, 0.056 * level, 0.004, at);
        glide(hit.gain, 0, 0.15 + 0.4 * level, at + 0.015);
    }

    return {
        /** Puts all that lasts where it should be by now. Unfed, the chord holds 6 s, sinks and dies. */
        show({ shares, order, full, fed, dusk }) {
            const now = soon(), left = 6 - (performance.now() - fed) / 1000;
            glide(fader.gain, 1, 0.25);
            voices.forEach((voice, i) => glide(voice, 0.037 * FAMILIES[i][0] * Math.sqrt(shares[i]), 0.24));
            glide(mess.offset, (1 - order) ** 1.6, 0.12);
            glide(depth.gain, 0.2 + 0.75 * order, 0.4);
            glide(night.gain, dusk, 0.6);
            swell.gain.cancelScheduledValues(now);
            glide(swell.gain, left > 0 ? full : full * 0.4 * Math.exp(Math.min(0, left + 3) / 5), 0.3);
            if (left > 0) glide(swell.gain, full * 0.4, 0.8, now + left);
            glide(swell.gain, 0, 5, now + Math.max(1, left + 3));
            swell.gain.setValueAtTime(0, now + Math.max(2, left + 34)); // true silence, so the echo can rest
        },
        land(k, pan, force) {
            const hit = gain(0.085 + 0.27 * force ** 2, node(StereoPannerNode, { pan: pan * 0.8 }, line));
            const dull = node(BiquadFilterNode, { frequency: 2500 + 9000 * force }, hit), playbackRate = FAMILIES[k - 1][2] * (0.997 + Math.random() * 0.006);
            node(AudioBufferSourceNode, { buffer: sounds.glass, playbackRate }, dull).start(0, 1.8 * Math.floor(Math.random() * 4), 1.8);
        },
        month: strike,
        sum(a, b) {
            cut();
            for (let i = 0, at = soon(); i <= b; i++, at += 0.17) strike((a + i) % 12, i === b ? 1 : 0.45, at);
        },
        hush() {
            cut();
            for (const each of [fader, swell, night]) glide(each.gain, 0, 0.03);
        },
        /** Empties the echo, or it would ring on next time. */
        empty: () => { echo.buffer = sounds.echo; },
    };
}

/** Sound for the page, off until start(). The page may call anything at any time. */
export function createSound() {
    let ac, worker, hall, rest, playing = false;
    // What the page last said, so that sound turned on late joins in there.
    const page = { shares: Array(6).fill(1 / 6), order: 0, full: 0.7, fed: -Infinity, dusk: 0 };
    const wanted = () => playing && !document.hidden;
    const tell = (news) => { Object.assign(page, news); if (wanted()) hall?.show(page); };
    const awake = () => (wanted() && ac?.state === "running" ? hall : null);

    /** Plays if the visitor asked and the page is on show, or else rests. */
    function follow() {
        clearTimeout(rest);
        if (wanted()) {
            ac.resume().catch(() => {});
            hall?.show(page);
        } else {
            hall?.hush();
            rest = setTimeout(() => { hall?.empty(); ac.suspend(); }, 300);
        }
    }

    function begin() {
        try { navigator.audioSession.type = "playback"; } catch { /* Safari only: play with the ringer off */ }
        // One rate everywhere: a studio's 96 kHz doubles the work, a headset's 16 kHz dulls the glass.
        ac = new AudioContext({ latencyHint: "playback", sampleRate: 48000 });
        document.addEventListener("visibilitychange", () => { if (playing) follow(); });
        // Browsers hold sound back until the page is first touched, and again after a phone call.
        for (const touch of ["pointerup", "keydown"]) addEventListener(touch, () => { if (playing && ac.state !== "running") follow(); });
    }

    function make() {
        worker = new Worker(new URL("./sound-worker.js?v=21", import.meta.url), { type: "module" });
        worker.onmessage = ({ data }) => {
            worker.terminate();
            const sounds = {};
            for (const [name, sides] of Object.entries(data)) {
                sounds[name] = ac.createBuffer(sides.length, sides[0].length, ac.sampleRate);
                sides.forEach((side, i) => sounds[name].copyToChannel(side, i));
            }
            hall = build(ac, sounds);
            follow();
        };
        worker.onerror = () => { worker = null; }; // lost: ask again next time
        worker.postMessage({ rate: ac.sampleRate, phone: matchMedia("(pointer: coarse)").matches });
    }

    return {
        /** What the visitor last asked for. */
        get playing() { return playing; },
        /** Outside a click it may have to wait for the next one. */
        start() {
            playing = true;
            try {
                if (!ac) begin();
                if (!worker) make();
                follow();
            } catch { /* the page goes on without sound */ }
        },
        stop() {
            playing = false;
            if (ac) follow();
        },
        /** Each family's share of the living neurons, k = 1 to 6, and how clean their circles are, 0 to 1. */
        learn: (shares, order) => tell({ shares, order, full: order < 1 ? 0.7 : page.full, fed: performance.now() }),
        /** The whole chord. It dies away by itself: nobody should read over a drone. */
        sunrise: () => tell({ order: 1, full: 1, fed: performance.now() }),
        /** Candles and one quiet low D, 0 to 1. */
        dusk: (dusk) => tell({ dusk }),
        /** One pane of family k settles: pan -1 to 1, force 0 to 1. */
        land: (k, pan, force) => awake()?.land(k, pan, force),
        /** One month's bell. December is 0; level is 0 to 1. */
        month: (m, level) => awake()?.month(m, level),
        /** Month a, then b steps around the year. The answer is last and loudest. */
        sum: (a, b) => awake()?.sum(a, b),
    };
}
