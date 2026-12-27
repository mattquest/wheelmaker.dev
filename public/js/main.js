// The page: what the network is up to, asking it sums, turning the wheel, and the contact form.
import { createFlights } from "./flights.js?v=22";
import { RINGS } from "./window/design.js?v=22";
import { MONTHS } from "./window/network.js?v=22";
import { createSound } from "./window/sound.js?v=22";
import { createStage } from "./window/stage.js?v=22";

const $ = (selector) => document.querySelector(selector), root = document.documentElement;
const MONTH = ["December", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November"];
const NUMBER = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "all ten"];
const mod = (a, n) => ((a % n) + n) % n, notch = Math.PI * 2 / MONTHS;
const say = (node, text) => { if (node.textContent !== text) node.textContent = text; };

/* ---------------- Where things are on the page ---------------- */

const tallScreen = matchMedia("(max-aspect-ratio: 23/20)"), calm = matchMedia("(prefers-reduced-motion: reduce)");
let stage = null, moving = !calm.matches;
/** On a tall screen a place with more words than fit scrolls, and they dissolve where they reach the window. */
const blocks = [...document.querySelectorAll(".how .words > *, .dusk .words > *")].map((node) => ({ node, top: 0, height: 0, cut: null }));

function measure() {
    const span = (node) => { const r = node.getBoundingClientRect(); return { top: r.top + scrollY, bottom: r.bottom + scrollY, left: r.left, right: r.right }; };
    const stones = [...document.querySelectorAll(".stone")].map((node) => ({ node, ...span(node) })), floor = span($(".floor")), L = $(".screen").offsetHeight;
    for (const b of blocks) { const { top, bottom } = span(b.node); Object.assign(b, { top, height: bottom - top }); }
    flights.measure();
    // The name in the wall: its lines as they stand, how large, and where the last one ends.
    const h1 = $("h1"), words = [...h1.children].map((word) => word.textContent.toUpperCase()), ends = [...h1.children].map((word) => span(word).bottom), name = { lines: ends[1] > ends[0] + 1 ? words : [words.join("·")], size: parseFloat(getComputedStyle(h1).fontSize), bottom: ends[1] };
    return { name, W: root.clientWidth, L, H: document.body.offsetHeight, tall: tallScreen.matches, hero: span($(".hero")), words: span($(".how .words")).right, how: span($(".how")), stones, floor, contact: span($("#contact")) };
}
/** The boxes of the words that stand over the hall just now. */
const words = () => [...document.querySelectorAll("h1 span, .lead, .caption, .menu, .doors > *, .how .words > *")].filter((node) => node.offsetWidth).map((node) => node.getBoundingClientRect());
const flights = createFlights({ moving: () => moving, leave: () => teach(-1, true), arrive: () => { shown = false; tag.hidden || point(null); } });

/* ---------------- What the network is doing ---------------- */

const progress = $("#progress"), question = $("#question"), guess = $("#guess");

let steps = [], lesson = -1;
/** This visitor's own training run, in words. Every number comes from it. */
function tell({ points: { heart, apart, pattern }, result: { sum: [start, plus], practiced: { length: all }, unseen }, net }) {
    const right = net.right(unseen), example = `${MONTH[start]} plus ${plus}`, truth = (start + plus) % MONTHS, says = net.ask(start, plus);
    steps = [
        ["start", `It started out knowing nothing. It got ${all} problems to practice, and ten more were held back to test it. One of those was ${example}.`],
        heart && ["heart", `After ${heart.step} rounds it knew ${heart.practiced === all ? `all ${all}` : `${heart.practiced} of the ${all}`} by heart, and got ${heart.unseen ? `only ${NUMBER[heart.unseen]}` : "none"} of the ten right.${heart.guess === truth ? "" : ` It thought ${example} was ${MONTH[heart.guess]}.`}`],
        apart && ["apart", `Then the memorizing fell apart. Every round also shrinks its numbers by 2 percent, and knowing things by heart takes big numbers. By round ${apart.step} it was down to ${apart.practiced} of its ${all}.`],
        ["pattern", `What it found ${heart ? "instead " : ""}is that the year is a circle. ${pattern ? `By round ${pattern.step} it` : "It"} had ${right === 10 ? "all ten" : `${NUMBER[right]} of the ten`} right, with nothing to go on but the problems it practiced.`],
        ["test", "Those ten are an eval: a test of whether an AI learned the job or just the examples. I build the same kind of test for real products."],
        ["neurons", "A sum goes in at the twelve small panes around the middle. Every pane in the three rings beyond is one neuron, and the colors of its glass show how it reacts to each month."],
        ["answers", `The answer comes out at the rim. For ${example}, this one ${says === truth ? "" : "wrongly "}says ${MONTH[says]}.`],
    ].filter(Boolean);
    answer.classList.toggle("errs", right < 10);        // keeps room for what it says about a wrong answer
}
/** Tells one step of the story, while the glass flies apart and comes together to match. At -1 the window is whole again. */
function teach(i, leaving = false) {
    if (i === lesson) return;
    const box = $("#lesson"), inside = box.contains(document.activeElement);
    lesson = i;
    box.hidden = i < 0;
    $("#play").hidden = i >= 0;
    stage?.teach(steps[i]?.[0]);
    if (i < 0) return void (inside && !leaving && $("#learn").focus({ preventScroll: true }));
    point(null);
    say($("#step"), steps[i][1]);
    say($("#next"), i === steps.length - 1 ? "Done" : "Next");
}
$("#learn").addEventListener("click", () => {
    if (!stage?.show?.whole || !steps.length) return;
    stage.show.forget();
    waiting = false;
    teach(0);
    $("#next").focus({ preventScroll: true });
});
$("#next").addEventListener("click", () => teach(lesson + 1 < steps.length ? lesson + 1 : -1));
$("#back").addEventListener("click", () => teach(lesson - 1));

/** The problem in the opening: one the network never practices, and what it makes of it so far. */
function report({ look, over, net }) {
    // The sum above it is one of the ten that were held back.
    say(progress, `This wheel is a small neural network ${over ? "that just learned" : "learning"} to add months in your browser. The sum above is a test it never practices. I build the same kind for real products.`);
    if (!look) return;
    const [start, plus] = look.sum, month = over ? net.ask(start, plus) : look.guess;
    say(question, `${MONTH[start]} plus ${plus}?`);
    say(guess, MONTH[month]);
    say($("#wrong"), over && month !== (start + plus) % MONTHS ? "That’s wrong." : "");      // it happens to one window in a hundred
    root.classList.toggle("learned", over);
}

/* ---------------- What that sounds like ---------------- */

const sound = createSound();
let heard = null, atTop = 0, risen = false, dim = 0;

/** Each family of neurons' share of what is still alive, for waves that go around one to six times, and how clean those waves are. */
function choir({ shapes }) {
    const shares = Array(6).fill(0);
    let all = 0, clean = 0;
    for (let i = 0; i < shapes.length; i += 13) {
        const powers = shares.map((_, h) => shapes[i + h] ** 2 + shapes[i + 6 + h] ** 2), most = Math.max(...powers), strength = shapes[i + 12];
        shares[powers.indexOf(most)] += strength;
        all += strength;
        clean += strength * most / powers.reduce((a, b) => a + b);
    }
    return [shares.map((s) => s / all), Math.min(1, Math.max(0, (clean / all - 0.4) / 0.55))];
}
function listen({ place, show, day, turned }) {
    if (show.look && show.look !== heard) sound.learn(...choir(heard = show.look));
    for (const i of show.landed) {
        const { x, from, to, neuron, month } = show.result.panes[i];
        sound.land(neuron?.k ?? 1 + mod(month, 6), x, Math.min(1, (to - from) * 4));
    }
    if (day > 0.3 !== risen && (risen = day > 0.3)) sound.sunrise();
    const dusk = Math.round(place.dusk * 50) / 50;
    if (dusk !== dim) sound.dusk(dim = dusk);
    const top = Math.round(turned / notch);
    if (top !== atTop && held) sound.month(mod(-top, MONTHS), 0.5);
    atTop = top;
}

/* The page opens silent. The hall sounds only for someone who has turned its switch on, and then for as long as this browser session lasts. The interview is always heard, and leaves the switch as it was. */
let loud = false;
try { loud = sessionStorage.getItem("sound") === "on"; } catch { /* nothing may be kept: the switch lasts until the next reload */ }

const film = $("#film"), player = film.querySelector("video"), cutout = $("#cutout"), aloud = $("#aloud"), pause = $("#pause"), spoken = $("#spoken");
let video = player;                                 // the one that plays: in a frame of its own, or in the hall
/** The hall sounds when it is wanted, there is a hall, and nobody is talking in the interview. */
function hum() {
    const on = loud && Boolean(stage) && !film.open;
    if (on !== sound.playing) on ? sound.start() : sound.stop();
}
const speaker = $("#sound");
speaker.ariaPressed = String(loud);
speaker.addEventListener("click", () => {
    speaker.ariaPressed = String(loud = !loud);
    try { sessionStorage.setItem("sound", loud ? "on" : "off"); } catch { /* as above */ }
    hum();
});

/* ---------------- The interview ---------------- */

/** Always with sound. Where the browser refuses, as it may when a link leads straight here, a button asks for the click it needs. */
async function play() {
    aloud.hidden = true;
    video.muted = false;
    try {
        await video.play();
    } catch (error) {
        aloud.hidden = error.name !== "NotAllowedError" || !film.open;
        if (!aloud.hidden) aloud.focus();
        pause.hidden = !aloud.hidden;
    }
}
let broken = false, wanted = location.hash === "#interview" && Boolean(film.showModal);
/** A link has led straight here. The interview begins once it is clear where: in the hall, if there is one. */
function arrive() {
    if (!wanted) return;
    wanted = false;
    watch();
}
/** The interview is given in the hall, where Matt sits. Without a hall, or if things should hold still, it is an ordinary film. */
function watch() {
    if (film.open) return;
    const live = Boolean(stage?.hosts) && !broken;
    video = live ? cutout : player;
    film.classList.toggle("live", live);
    root.classList.toggle("filming", live);
    if (live) {
        if (cutout.currentTime) cutout.currentTime = 0;
        teach(-1, true);
        point(null);
        stage.show.forget();
        waiting = false;
        stage.interview(true);
    }
    film.showModal();
    hum();                                          // the hall is quiet until the interview is over
    play();
}
// Without this script, or in a browser too old for it, the link opens the film itself.
if (film.showModal) {
    for (const link of document.querySelectorAll("[data-film]")) link.addEventListener("click", (event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        watch();
    });
    $(".guest").addEventListener("click", watch);
    // Someone who is about to ask should not have to wait for it.
    for (const node of [$("#watch"), $(".guest")]) node.addEventListener("pointerenter", () => { if (stage?.hosts && cutout.preload === "none") { cutout.preload = "auto"; cutout.load(); } });
}
/** Stops them, or lets them go on. While the film is still loading a tap stops nothing: whoever is impatient wants to hear them. */
const stop = () => (video.paused ? play() : video.currentTime && video.pause());
aloud.addEventListener("click", play);
pause.addEventListener("click", stop);
for (const one of [player, cutout]) one.addEventListener("playing", () => { aloud.hidden = true; pause.hidden = false; });       // or started with its own controls
for (const type of ["play", "pause"]) cutout.addEventListener(type, () => say(pause, cutout.paused ? "Play" : "Pause"));
cutout.addEventListener("ended", () => film.close());
// If the browser cannot play this one after all, there is still the ordinary film.
for (const node of [cutout, cutout.querySelector("source:last-of-type")]) node.addEventListener("error", () => {
    broken = true;
    if (video !== cutout || !film.open) return;
    film.addEventListener("close", watch, { once: true });
    film.close();
});
$("#leave").addEventListener("click", () => film.close());
film.addEventListener("click", ({ target }) => target === film && (video === cutout ? stop() : film.close()));
film.addEventListener("close", () => {
    video.pause();
    stage?.interview(false);
    if (!stage) root.classList.remove("filming");       // in the hall the words come back when the viewer does
    spoken.textContent = "";
    if (location.hash === "#interview") history.replaceState(null, "", location.pathname + location.search);
    hum();
});
// The hall shows what is said in letters of its own: questions in quotation marks.
const lines = cutout.querySelector("track").track;
lines.mode = "hidden";
lines.addEventListener("cuechange", () => {
    const [who, words = ""] = (lines.activeCues[0]?.text ?? "").split(/: (.*)/s);
    spoken.classList.toggle("asks", who === "Interviewer");
    say(spoken, who === "Interviewer" ? `“${words}”` : words);
});

/* ---------------- Asking it a sum, and turning the wheel ---------------- */

const menu = $(".menu"), sitter = $(".guest"), from = $("#from"), add = $("#add"), answer = $("#answer"), grip = $(".grip"), tag = $(".tag");
const WAITING = '<span aria-hidden="true">…</span>';
let months = 3, waiting = false, said = "", held = null, picked = 0, current = null, told = null, finished = null, wheel = null, chosen = false, shown = false;

function showSum() {
    say(add, `plus ${months} ${months === 1 ? "month" : "months"}`);
}
/** Turns the wheel so the right answer stands at the top, the short way round from where it is. */
function aim() {
    const now = Math.round(stage.turn / notch), to = -(Number(from.value) + months);
    stage.turnTo((now + mod(to - now + 6, MONTHS) - 6) * notch);
}
function turn() {
    aim();
    stage.show.forget();
    waiting = true;
    said = "";
    answer.innerHTML = WAITING;
}
function ask(light) {
    // Its first answer comes as the sun breaks through, so nothing else is dimmed for it.
    const a = Number(from.value), month = light ? stage.show.ask(a, months, chosen || shown ? 0.5 : 0) : stage.show.net.ask(a, months), right = (a + months) % MONTHS;
    said = `<span class="unseen">${MONTH[a]} plus ${months}. </span>The network says <b>${MONTH[month]}.</b>${month === right ? "" : ` It’s wrong. The answer is ${MONTH[right]}.`}`;
    if (light) sound.sum(a, months);
    else answer.innerHTML = said;
}
/** Someone has asked for a sum of their own. */
function step(by) {
    chosen = true;
    answer.ariaLive = "polite";
    months = mod(months + by, MONTHS);
    showSum();
    if (stage?.show?.result) turn();
}
$("#more").addEventListener("click", () => step(1));
$("#fewer").addEventListener("click", () => step(-1));
$(".steps").addEventListener("keydown", (event) => event.repeat && event.key === "Enter" && event.preventDefault());       // held down, it would only spin the wheel
from.addEventListener("change", () => step(0));
$("#ask").addEventListener("submit", (event) => event.preventDefault());
showSum();

/** Which way the pointer lies from the hub, clockwise from the top. A hand that took hold of the reflection turns that, so for it down is up. */
const angle = (event, mirrored) => Math.atan2(event.clientX - wheel.x, (wheel.y - event.clientY) * (mirrored ? -1 : 1));
/** The pane under the pointer, in the window or in the water: which ring it is in, and how far round the wheel's own circle. */
function under(event) {
    const r = Math.hypot(event.clientX - wheel.x, event.clientY - wheel.y) / wheel.r, ring = Math.min(RINGS.length - 1, RINGS.filter(({ to }) => r > to).length);
    return r > 1.03 ? -1 : ring && (ring - 1) * MONTHS + 1 + mod(Math.round((angle(event, event.clientY > wheel.y) - stage.turn) / notch), MONTHS);
}
function describe({ part, month, neuron }) {
    if (part === "month") return `${MONTH[month]}, one of twelve answers.`;
    if (part === "input") return `${MONTH[month]} goes in here. So does ${month}, when you add ${month} ${month === 1 ? "month" : "months"}.`;
    if (neuron.pure < 0.5) return "One neuron. It never settled into a wave.";
    const W = stage.show.net.W.subarray(neuron.i * MONTHS, (neuron.i + 1) * MONTHS), mean = W.reduce((a, b) => a + b) / MONTHS, swing = [...W].map((w) => Math.abs(w - mean));
    const times = ["", "once", "twice", "three times", "four times", "five times", "six times"][neuron.k];
    return `One neuron. Its wave goes around the year ${times}, strongest in ${MONTH[swing.indexOf(Math.max(...swing))]}.`;
}
function point(event, i = event && wheel && !held && stage.show.whole ? under(event) : -1) {
    stage?.point(i, event?.pointerType === "mouse" ? 0.5 : 0.72);        // a finger covers the pane, so there the light alone has to show it
    tag.hidden = i < 0;
    if (i < 0) return;
    say(tag, describe(stage.show.result.panes[i]));
    // Beside the mouse, or else in the other half of the window, where it hides nothing.
    const { offsetWidth: w, offsetHeight: h } = tag, far = wheel.r * 0.3, [x, y] = event.pointerType === "mouse"
        ? [event.clientX + 18, event.clientY + 22 + h > innerHeight ? event.clientY - h - 14 : event.clientY + 22]
        : [wheel.x - w / 2, event.clientY < wheel.y ? wheel.y + far : wheel.y - far - h];
    tag.style.transform = `translate(${Math.min(Math.max(12, x), innerWidth - w - 12)}px,${Math.min(Math.max(64, y), innerHeight - h - 12)}px)`;
}
grip.addEventListener("pointerdown", (event) => {
    if (event.button || held || !stage.show.whole) return;
    const mirrored = event.clientY > wheel.y;
    held = { finger: event.pointerId, mirrored, angle: angle(event, mirrored), turned: stage.turn, by: 0, x: event.clientX, y: event.clientY, moved: false };
    grip.setPointerCapture(event.pointerId);
    stage.turnTo(stage.turn, true);                 // it stops in the hand
});
grip.addEventListener("pointermove", (event) => {
    if (!held) return void (event.pointerType === "mouse" && point(event));
    if (!wheel || event.pointerId !== held.finger) return;
    const now = angle(event, held.mirrored);
    held.by += mod(now - held.angle + Math.PI, Math.PI * 2) - Math.PI;
    held.angle = now;
    if (!held.moved && Math.hypot(event.clientX - held.x, event.clientY - held.y) < (event.pointerType === "mouse" ? 6 : 14)) return;
    // A finger that sets off up or down is going to the next place, not turning the wheel.
    if (!held.moved && event.pointerType !== "mouse" && Math.abs(event.clientY - held.y) > Math.abs(event.clientX - held.x)) { held = null; return aim(); }
    if (!held.moved) flights.letGo();
    if (!held.moved) { held.moved = true; stage.show.forget(); point(null); answer.innerHTML = WAITING; }
    stage.turnTo(held.turned + held.by, true);
});
grip.addEventListener("pointercancel", (event) => {
    if (event.pointerId !== held?.finger) return;
    const { moved } = held;
    held = null;
    aim();                                          // that finger was scrolling the page, not turning the wheel
    if (moved) ask(false);
});
grip.addEventListener("pointerup", (event) => {
    if (event.pointerId !== held?.finger) return;
    const { moved } = held;
    held = null;
    if (!moved) {
        aim();                                      // and goes on when it is let go
        return void (event.pointerType !== "mouse" && point(event));
    }
    // It settles on the nearest month, which is the sum that has been asked.
    months = mod(-Math.round(stage.turn / notch) - Number(from.value), MONTHS);
    step(0);
});
grip.addEventListener("pointerleave", (event) => event.pointerType === "mouse" && point(null));     // a finger always leaves
addEventListener("scroll", () => tag.hidden || point(null), { passive: true });
addEventListener("pointerdown", (event) => event.target === grip || tag.hidden || point(null));
addEventListener("keydown", (event) => event.key !== "Escape" || tag.hidden || point(null));
/** For anyone without a pointer: another pane every time, and what it does in words. */
$("#pick").addEventListener("click", () => {
    if (!wheel || !stage.show.whole) return;
    const { panes } = stage.show.result, high = ({ x, y }) => y * Math.cos(stage.turn) - x * Math.sin(stage.turn), some = panes.filter((p) => high(p) > 0.03), pane = some[(picked += 11) % some.length];        // of those above the water
    point({ clientY: wheel.y - high(pane) * wheel.r }, panes.indexOf(pane));
    say($("#pane"), ` ${tag.textContent}`);
});

/* ---------------- Every frame ---------------- */

/** The words of the opening wait until the window is finished. Whoever wants to go on before that, or is somewhere else, doesn't have to. */
function greet(slowly) {
    if (!root.classList.contains("waits")) return;
    root.style.setProperty("--greet", slowly ? "1.6s" : "0.4s");
    root.classList.replace("waits", "greets");
    setTimeout(() => root.classList.remove("greets"), 3000);
}
for (const type of ["pointerdown", "wheel", "keydown"]) addEventListener(type, () => greet(), { once: true, passive: true });
setTimeout(() => greet(), 15000);

function each(state) {
    const { S, place, show, still, wheel: seen, rest, guest, near } = state, filming = root.classList.contains("filming");
    if (!root.classList.contains("gl")) root.classList.add("gl");
    if (still || show.over || flights.here !== "top") greet(!still && show.over);
    report(show);
    listen(state);
    if (still || stage.hosts) arrive();
    if (filming && !film.open && near < 0.25) root.classList.remove("filming");
    if (current && show !== current) {
        waiting = shown = false;
        answer.textContent = said = "";
    }
    current = show;
    if (show.result && told !== show.result) {      // the words are there long before the glass is in place, so nothing jumps under a reader
        told = show.result;
        tell(show);
        if (!chosen) [from.value, months] = told.sum;
        showSum();
        stage.turnTo((1 - Number(from.value) - months) * notch, true);      // no glass is in place yet, so nobody sees this: only the last notch is left to turn when the sun comes out
    }
    if (show.dawned && finished !== show && !filming) {
        finished = show;
        if (kept.textContent) say(kept, `Window ${stage.seed.toLocaleString("en-US")} is ready.`);
        turn();                                     // its first answer, to the sum in the opening
    }
    if (!shown && !still && !filming && flights.here === "window" && !flights.flying && lesson < 0 && show.whole) {
        shown = true;                               // and once more beside the form, to show how it is asked
        turn();
    }
    if (waiting && lesson < 0 && stage.settled && show.whole && !held) {
        waiting = false;
        ask(!still);
    }
    if (said && show.answered) {                    // its words come when the light has reached the rim
        answer.innerHTML = said;
        said = "";
    }
    wheel = place.glued ? null : seen;
    // On a tall screen words stand under the wheel, so there it can only be held above the water. Elsewhere its reflection will do as well.
    const [x, y, r] = wheel ? [wheel.x, wheel.y, wheel.r].map(Math.round) : [0, 0, 0], where = `${x} ${y} ${r} ${tallScreen.matches}`;
    if (where !== grip.dataset.at) {
        grip.dataset.at = where;
        Object.assign(grip.style, { left: `${x - r}px`, top: `${y - r}px`, width: `${r * 2}px`, height: `${tallScreen.matches ? r : r * 2}px` });
    }
    // Whoever sits there can be clicked, unless words stand in front of them.
    sitter.hidden = !guest || flights.flying || (tallScreen.matches && blocks.some((b) => b.top - S < guest.top + guest.height && b.top + b.height - S > guest.top));
    if (guest) for (const [side, length] of Object.entries(guest)) sitter.style[side] = `${Math.round(length)}px`;
    grip.hidden = !wheel || !show.whole || flights.flying;
    // On a tall screen words that scroll up to the window dissolve as they get there, line by line. They rest just clear of it.
    const glassEnds = tallScreen.matches ? (seen ?? rest).y + 14 : -1e4;
    for (const b of blocks) {
        const cut = Math.round(Math.min(b.height, Math.max(-14, glassEnds - b.top + S)));
        if (cut === b.cut) continue;
        b.cut = cut;
        b.node.classList.toggle("cut", cut > -14);
        b.node.classList.toggle("gone", cut >= b.height);
        b.node.style.setProperty("--cut", `${cut}px`);
    }
    flights.draw(S);
}

/* ---------------- Keeping a window ---------------- */

const kept = $("#kept"), fresh = () => 1 + crypto.getRandomValues(new Uint32Array(1))[0] % 999999;
function grow(number) {
    stage.grow(number);
    for (const node of document.querySelectorAll(".number")) say(node, number.toLocaleString("en-US"));
    chosen = false;
    point(null);
    say($("#pane"), "");
    address();
}
/** Keeps the address that of this very window, also when the Back button brings up an older one. */
const address = () => history.replaceState(null, "", `?window=${stage.seed}${location.hash}`);
addEventListener("popstate", () => stage && address());
$("#again").addEventListener("click", () => {
    grow(fresh());
    say(kept, `Growing window ${stage.seed.toLocaleString("en-US")}…`);
});
async function save() {
    if (!stage.ready) return void say(kept, "The network is still learning. Try again in a moment.");
    say(kept, "");                                  // so that it is read out again if it is saved again
    const link = document.createElement("a");
    link.href = URL.createObjectURL(await stage.picture(2048));
    link.download = `wheel-window-${stage.seed}.jpg`;
    link.click();
    say(kept, "Picture saved.");
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
$("#save").addEventListener("click", save);
const sheet = matchMedia("(pointer: coarse)").matches && navigator.share;
if (sheet) say($("#link"), "share it");
$("#link").addEventListener("click", async () => {
    const link = `${location.origin}/?window=${stage.seed}`;
    if (sheet) return void navigator.share({ title: document.title, url: link }).catch(() => {});
    say(kept, "");
    say(kept, await navigator.clipboard.writeText(link).then(() => "Link copied. It opens this same window.", () => link));
});

/* ---------------- Motion ---------------- */

const motion = $("#motion");
function setMotion(on) {
    moving = on;
    motion.ariaPressed = String(on);
    stage?.rest(!on);
}
motion.addEventListener("click", () => setMotion(!moving));
calm.addEventListener("change", () => setMotion(!calm.matches));

const panel = $("#menu");
// A choice closes the menu, and so does a tap beside it, which then goes no further.
panel.addEventListener("click", ({ target, clientX: x, clientY: y }) => {
    const { left, right, top, bottom } = panel.getBoundingClientRect(), beside = target === panel && (x < left || x > right || y < top || y > bottom);
    if (beside || target.closest("a, [type=submit]")) panel.hidePopover();
});
// So does leaving it with the Tab key, which would otherwise go on to things behind it.
addEventListener("focusin", ({ target }) => target === menu || panel.contains(target) || panel.hidePopover?.());

/* ---------------- Contact form ---------------- */

const form = $("#contact-form"), send = form.querySelector("button"), sent = $("#sent"), fields = [...form.querySelectorAll("[data-problem]")];
/** Writes what is wrong with a box under it. */
const complain = (field, problem) => {
    field.ariaInvalid = String(Boolean(problem));
    $(`#${field.id}-problem`).textContent = problem;
    return Boolean(problem);
};
const mark = (field) => complain(field, field.validity.valid && field.value.trim() ? "" : field.type === "email" && field.value.trim() ? "That email address looks incomplete." : field.dataset.problem);
form.noValidate = true;                             // these words instead of the browser's own
let sending = false;
/** A group of candles for every box that is filled in, and the brass line under the box lights up with it. */
function candles() {
    const lit = ["#name", "#email", "#company", "#message"].map((id) => {
        const box = $(id), done = box.value.trim() !== "" && box.validity.valid;
        box.parentElement.classList.toggle("lit", done);
        return Number(done);
    });
    stage?.candles(lit);
}
// Nothing is marked until the letter is sent: a complaint that appears on leaving a box would move the button from under the pointer.
for (const field of fields) field.addEventListener("input", () => field.ariaInvalid === "true" && mark(field));
form.addEventListener("input", candles);

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending) return;
    const wrong = fields.filter(mark);
    if (wrong.length) return wrong[0].focus();
    sending = true;
    send.ariaDisabled = "true";                     // not `disabled`, which would throw away the keyboard's place
    sent.textContent = "Sending your message…";
    try {
        const response = await fetch(form.action, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(Object.fromEntries(new FormData(form))),
        });
        const reply = await response.json().catch(() => ({}));
        if (response.ok && reply.status === "ok") {
            form.reset();                           // the candles burn on
            stage?.glow();
            sent.textContent = "Message sent. I’ll reply by email.";
        } else if (reply.errors) {
            sent.textContent = "";
            for (const [name, [problem]] of Object.entries(reply.errors)) complain($(`#${name}`), problem);
            form.querySelector('[aria-invalid="true"]').focus();
        } else {
            sent.textContent = reply.message ?? "The message didn’t send. Try again in a minute.";
        }
    } catch {
        sent.textContent = "Couldn’t reach the server. Check your connection and try again.";
    }
    sending = false;
    send.ariaDisabled = "false";
    if (sent.textContent) sent.scrollIntoView({ block: "nearest" });
});

if (new URLSearchParams(location.search).get("resume_error") === "rate_limit") {
    $("#resume-problem").textContent = "That’s a lot of downloads. Try again in a minute.";
    greet();
}

/* ---------------- Start ---------------- */

/** Without WebGL, or in a high-contrast theme, there is one still picture of a finished window, and plain words. */
function flat() {
    stage = wheel = held = null;
    grip.hidden = tag.hidden = true;
    root.classList.remove("gl", "filming");
    teach(-1, true);
    hum();
    say(progress, "This wheel is a small neural network that learned to add months.");
    greet();
    arrive();
    for (const { node } of blocks) node.classList.remove("cut", "gone");
    document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: "/css/flat.css?v=22", onload: () => flights.stop() }));
}
const fonts = Promise.all([document.fonts.load("400 50px Newsreader"), document.fonts.load("50px Cinzel", "MATRDECH"), document.fonts.load("50px \"Instrument Sans\"")]).catch(() => {});
if (!matchMedia("(forced-colors: active)").matches) flights.start();
stage = matchMedia("(forced-colors: active)").matches ? null : createStage({ host: $(".hall"), fonts, measure, words, each, follow: flights.follow, films: { still: "/cutout.jpg", quiet: [["/cutout-quiet.mp4", "video/mp4"], ["/cutout-quiet.webm", "video/webm"]], film: cutout }, slow: () => setMotion(false), failed: flat });
if (stage) {
    report({});
    setMotion(moving);
    if (!moving || flights.here !== "top") greet();
    hum();
    const asked = Number(new URLSearchParams(location.search).get("window"));
    grow(Number.isInteger(asked) && asked > 0 && asked < 1e6 ? asked : fresh());
    candles();                                      // some browsers put a half-written letter back after a reload
    new ResizeObserver(() => {
        stage?.lay();
        if (stage) flights.settle();
    }).observe(document.body);
    addEventListener("resize", () => { stage?.lay(); if (stage) flights.land(); });
} else flat();
setTimeout(arrive, 9000);
