// Plays one window from the first rough lump to full daylight, takes it apart and back together as its story is told,
// and lights it up when it is asked a sum. What it shows is the real training run: time never gets ahead of the learning.
import { FIELDS } from "./design.js?v=21";
import { HOLDS, createFlight, stepAt, timeOf } from "./flight.js?v=21";
import { reader } from "./network.js?v=21";
import { createSparks } from "./sparks.js?v=21";

const NEURONS = 384;
const SPEED = 7;                             // how much faster than life the lesson may run to catch up with the reader
const REST = 4;                              // seconds after the last pane until the glow has gone and the clock stops
// Where the replay stands beside each part of the story, in seconds of the opening. The glass stays in the air until the pattern is found.
const STORY = { start: 0, heart: 0.8, apart: 1.2 };
const clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const pulse = (t, fade) => (t < 0 ? 0 : smooth(t / 0.12) * Math.exp(-t / fade));

// Which panes light up beside the words about each part of the window. `s` runs from 0 to 1 while those words stand there, `said` is the month it answers with there.
const RINGS = { hub: 0.20, near: 0.28, mid: 0.38, far: 0.48 };
const PARTS = {
    input: (p) => (p.part === "input" ? 1 : 0),
    neurons: (p, s) => (p.neuron ? smooth((s - RINGS[p.part]) / 0.1) : PARTS.input(p) * smooth(s / 0.1)),
    answers: (p, s, said) => (p.part === "month" ? smooth((s - 0.2 - 0.025 * p.month) / 0.06) * (p.month === said ? 1.6 : 0.35) : 0),
};

/** The turning points of a training run: when it knew the most by heart, when that had fallen apart, and when it had the pattern. */
function turningPoints(looks, { step }, right) {
    let peak = looks[0], heart, apart, most = 8;
    for (const l of looks.filter((l) => l.step < step)) {
        if (l.practiced > peak.practiced) peak = l;
        if (peak.practiced - l.practiced > most) [heart, apart, most] = [peak, l, peak.practiced - l.practiced];
    }
    return { heart, apart, pattern: looks.find((l) => l.step > (apart?.step ?? 0) && l.unseen >= right) };
}

/** `room()` says where someone stands who watches the glass in the air, and which words it has to keep clear of. */
export function createShow(scene, seed, room, water) {
    const sparks = createSparks(seed, water), flight = createFlight(seed, NEURONS, sparks), looks = [], light = { sun: 0, day: 0, flare: 0 };
    let played = 0, clock = 0, shown = 0, at = 0, outlines = true, painted = null, gains = new Float32Array(FIELDS), asked = null, pointed = -1, singled = -1, focus = 0, hush = 0, pace, wrong = -1, said = -1;
    scene.setWindow();
    flight.hang(room(), 6);
    sparks.fling([0, 1, 1], [0, 0, 0], [0, 0, 0], 0.001, 0.001);         // one that nobody sees, so that drawing them has been tried before the first real ones fly
    const show = {
        over: false, whole: false, look: null, landed: [], result: null, net: null, points: null,

        /** Takes whatever the training sends: a look at the network, or the finished window. */
        hear(message) {
            if (!message.done) return void looks.push(message);
            show.result = message;
            show.net = reader(message.weights);
            const { heart, apart, pattern } = show.points = turningPoints(looks, message, show.net.right(message.unseen)), [start, plus] = message.sum;
            said = show.net.ask(start, plus);
            if (heart) pace = [[0, 0], [STORY.heart, heart.step], [STORY.apart, apart.step], [2.6, (pattern ?? message).step]];
            // The month it wrongly gave when it knew its problems by heart.
            wrong = heart && heart.guess !== (start + plus) % 12 ? message.panes.findIndex((p) => p.part === "month" && p.month === heart.guess) : -1;
            scene.setWindow(message.slabs);
            flight.assign(message);
            outlines = true;
            painted = null;
        },
        /** Whether the finished window has been seen in the sun for a moment. */
        get dawned() { return played > flight.end + 0.9; },
        /** Seconds since the glass was first seen. */
        get age() { return clock; },
        /** How far the window has come, from the first look at the glass until just after the last pane is in. */
        get progress() { return 1 - (1 - clamp(played / (flight.end + 0.8))) ** 1.6; },
        /** Skips straight to the finished window. Only once it is known. */
        finish() {
            played = shown = flight.end + REST;
            light.sun = light.day = 1;
            painted = null;
        },
        /** The picture of the window has gone and has to be painted again. */
        repaint() {
            painted = null;
        },
        /** Lights every field, for a picture of the window. The next step goes on from where things were. */
        complete(turn) {
            scene.paint(new Float32Array(FIELDS).fill(1), turn);
            scene.setPieces(flight.data, 0);
            scene.setSparks(null);
            show.repaint();
        },
        /** Puts a sum to the network and lights the way it takes: in at the hub, through the neurons, out at the rim. */
        ask(a, b, dim = 0.5) {
            const answer = show.net.ask(a, b), push = show.net.drive.map((v) => v * v), most = Math.max(...show.result.panes.map((p) => (p.neuron ? push[p.neuron.i] : 0)));
            asked = { a, b, answer, dim, push: push.map((v) => v / most), at: 0 };
            return answer;
        },
        /** Whether the light has reached the answer, and the month it says once it has. */
        get answered() { return asked?.at > 0.95; },
        get lit() { return show.answered ? asked.answer : -1; },
        forget() {
            asked = null;
            painted = null;
        },
        /** Singles out the pane someone is pointing at: the others step back, by `dim`. */
        point(i, dim) {
            pointed = i;
            if (i < 0 || i === singled) return;
            singled = i;
            hush = dim;
            painted = null;
        },
        /** What becomes of that wrong month in the story: it flies to the rim all alone, stands there, and falls out again. */
        lone({ from, to, t }) {
            const pane = show.result.panes[wrong], home = clamp((t - 0.2) / 0.4), fallen = clamp((t - 0.25) / 0.45);
            if (to === "heart") return { pane, home, seated: home === 1 };
            if (from === "heart") return { pane, home: 1, fallen, seated: !fallen };
            return from === "apart" ? { pane, home: 0, back: clamp(t / 0.3) } : null;
        },
        /** `turn` is how far the wheel has been turned, in radians, clockwise. Beyond `clear` meters from the window no glass hangs. `reading` says which words are beside it, or `at` which moment of the opening it stands; `still` keeps the glass in place. */
        step(dt, { turn, eye, clear, reading, still }) {
            const { result } = show, before = shown;
            played = Math.max(played, Math.min(played + dt, result ? flight.end + REST : Math.min(HOLDS, timeOf(looks.at(-1)?.step ?? 0))));
            clock += dt;
            show.over = played > flight.end;
            // Beside the words about the training, the glass flies apart and comes together again as they are read.
            const moment = (name) => STORY[name] ?? flight.end + 1.5, telling = show.over && !still && reading;
            const lesson = reading?.at ?? (telling ? moment(reading.from) + (moment(reading.to) - moment(reading.from)) * smooth(reading.t) : Infinity);
            shown = before + Math.max(-SPEED * dt, Math.min(show.over ? SPEED * dt : dt, Math.min(played, lesson) - before));
            const t = shown;
            if (before > flight.end && t <= flight.end) flight.hang(room(), 0);          // it flies apart around whoever reads that story, wherever they stand by now
            show.whole = t > flight.end;

            const step = stepAt(t, show.over ? pace : undefined), lone = telling && wrong >= 0 ? show.lone(reading) : null;
            while (at < looks.length - 1 && looks[at + 1].step <= step) at++;
            while (at > 0 && looks[at].step > step) at--;
            show.look = looks[at] ?? null;
            if (show.look && flight.learn(show.look.step, show.look.shapes)) outlines = true;
            // The sun is only as strong as the network is right about sums it has never seen. It flares as the last pane goes in.
            light.sun += ((show.look?.unseen ?? 0) / 10 - light.sun) * (1 - Math.exp(-dt / 0.35));
            light.day += (smooth((t - flight.end + 0.35) / 0.8) - light.day) * (1 - Math.exp(-dt / 0.22));
            light.flare = smooth((t - flight.end + 0.1) / 0.45) * Math.exp(-Math.max(0, t - flight.end - 0.35) / 0.8);

            show.landed = [];
            let glowing = t !== before || t < flight.end || light.flare > 0.06;
            for (let i = 0; i < FIELDS; i++) {
                const since = t - flight.landing(i);
                if (since >= 0 && before - flight.landing(i) < 0) show.landed.push(i);
                gains[i] = since < 0 ? 0 : 1 + 2.4 * Math.exp(-since / 0.17) + 0.8 * light.flare;
            }
            if (dt && t - before < 0.3) {
                show.landed.forEach((i) => flight.strike(i, turn));
                if (before < flight.end && t >= flight.end) flight.finale(eye[2]);
            }
            if (lone?.seated) gains[wrong] = Math.max(gains[wrong], 8);            // lit like a lantern: the sky behind it is still dark
            if (asked) {
                // The rest of the window dims while the light runs from the hub, out through each ring, to the answer.
                const s = asked.at += dt, rest = 1 - asked.dim * smooth(s / 0.2) * (1 - smooth((s - 1.7) / 1.4));
                result.panes.forEach((p, i) => {
                    const arrives = pulse(s - 0.12 - 0.8 * Math.hypot(p.x, p.y), 0.6);
                    if (p.part === "input" && (p.month === asked.a || p.month === asked.b)) gains[i] *= 1.4 + 3.4 * pulse(s, 1.3);
                    else if (p.neuron) gains[i] *= rest + 3.4 * asked.push[p.neuron.i] * arrives;
                    else if (p.month === asked.answer && p.part === "month") gains[i] *= Math.max(rest, 1.3 * smooth((s - 0.9) / 0.2)) + 2.8 * pulse(s - 0.92, 1.2);
                    else gains[i] *= rest;
                });
                glowing ||= s < 8;
            }
            const from = PARTS[reading?.from], to = PARTS[reading?.to];
            if ((from || to) && show.over) {
                // Beside the words about its parts, the rest of the window steps back.
                const k = smooth((reading.t - 0.35) / 0.3), dim = (from ? 1 - k : 0) + (to ? k : 0);
                result.panes.forEach((p, i) => { gains[i] *= 1 - 0.76 * dim + (from ? (1 - k) * from(p, 1, said) : 0) + (to ? k * to(p, reading.s, said) : 0); });
                painted = null;
            }
            const aim = pointed < 0 ? 0 : 1;
            if (focus !== aim) {
                focus = still || Math.abs(aim - focus) < 0.01 ? aim : focus + (aim - focus) * (1 - Math.exp(-dt / 0.3));
                glowing = true;
            }
            if (focus) for (let i = 0; i < FIELDS; i++) gains[i] *= 1 + (i === singled ? 2 : -1) * hush * focus;
            if (painted !== turn || glowing) scene.paint(gains, turn);
            painted = turn;
            scene.setPieces(flight.data, flight.at(t, clock, turn, eye, lone, clear), outlines && flight.outline);
            outlines = false;
            scene.setSparks(sparks);
            return { ...light, glowing: glowing || sparks.flying };
        },
    };
    return show;
}
