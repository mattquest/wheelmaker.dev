// The page: what the network is up to, asking it sums, turning the wheel, and the contact form.
import { MONTHS } from "./window/network.js?v=11";
import { createSound } from "./window/sound.js?v=11";
import { createStage } from "./window/stage.js?v=11";

const $ = (selector) => document.querySelector(selector), root = document.documentElement;
const MONTH = ["December", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November"];
const NUMBER = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "all ten"];
const mod = (a, n) => ((a % n) + n) % n, notch = Math.PI * 2 / MONTHS;
const say = (node, text) => { if (node.textContent !== text) node.textContent = text; };

/* ---------------- Where things are on the page ---------------- */

const tallScreen = matchMedia("(max-aspect-ratio: 23/20)"), calm = matchMedia("(prefers-reduced-motion: reduce)");
const blocks = [...document.querySelectorAll(".words > *, .slab")].map((node) => ({ node, top: 0, height: 0, sinks: Boolean(node.closest(".hero, .how")), told: "part" in node.dataset && node.id !== "ask", cut: null, dim: null }));
/** Words are read in the middle of the screen, or halfway between the window and the foot of a tall one. */
const readingLine = (L) => L * (tallScreen.matches ? 0.74 : 0.5);

function measure() {
    const span = (node) => { const r = node.getBoundingClientRect(); return { top: r.top + scrollY, bottom: r.bottom + scrollY, left: r.left, right: r.right }; };
    const slabs = [...document.querySelectorAll(".slab")].map(span), L = $(".screen").offsetHeight, tall = tallScreen.matches;
    for (const b of blocks) { const { top, bottom } = span(b.node); Object.assign(b, { top, height: bottom - top }); }
    const line = readingLine(L), lesson = [...document.querySelectorAll("[data-part]:not([hidden])")].map((node) => ({ name: node.dataset.part, at: (span(node).top + span(node).bottom) / 2 - line }));
    return { W: root.clientWidth, L, H: document.body.offsetHeight, tall, hero: span($(".hero")), words: span($(".hero .words")).right, how: span($(".how")), lesson, slabs, floor: { top: slabs[0].top, bottom: slabs.at(-1).bottom }, contact: span($("#contact")) };
}

let spot = null;
/** Notes which block is being read, and how far down it the reader is. */
function follow(S, L) {
    const at = S + readingLine(L), away = (b) => Math.max(b.top - at, at - b.top - b.height), block = blocks.filter((b) => b.height).reduce((a, b) => (away(b) < away(a) ? b : a));
    spot = { node: block.node, share: Math.min(1, Math.max(0, (at - block.top) / block.height)) };
}
/** Brings the reader back to that place when the page has changed shape around it. */
function resume() {
    if (!spot || scrollY < 40) return;
    let { node, share } = spot;
    while (!node.offsetHeight && node.previousElementSibling) [node, share] = [node.previousElementSibling, 1];         // the plain page leaves some out
    const { top, height } = node.getBoundingClientRect();
    scrollBy({ top: top + share * height - readingLine($(".screen").offsetHeight), behavior: "instant" });
}
tallScreen.addEventListener("change", resume);          // a phone has been turned around

/* ---------------- What the network is doing ---------------- */

const progress = $("#progress"), question = $("#question"), guess = $("#guess");

/** This visitor's own training run, in words. Every number comes from it. */
function tell({ points: { heart, apart, pattern }, result: { sum: [start, plus], practiced: { length: all }, unseen }, net }) {
    const right = net.right(unseen), example = `${MONTH[start]} plus ${plus}`, words = {
        start: `It started out knowing nothing. It got ${all} problems to practice, and ten more were held back to test it. One of those was ${example}.`,
        heart: heart && `After ${heart.step} rounds of practice it knew ${heart.practiced === all ? `all ${all}` : `${heart.practiced} of the ${all}`} by heart, but got ${heart.unseen ? `only ${NUMBER[heart.unseen]}` : "none"} of the ten right.${heart.guess === (start + plus) % MONTHS ? "" : ` It thought ${example} was ${MONTH[heart.guess]}.`}`,
        apart: apart && `Then the memorizing fell apart. Every round also shrinks the network’s numbers by 2 percent, and knowing things by heart takes big numbers. By round ${apart.step} it was down to ${apart.practiced} of its ${all} practice problems.`,
        pattern: `What it found ${heart ? "instead " : ""}is that the year is a circle. ${pattern ? `By round ${pattern.step} it` : "It"} had ${right === 10 ? "all ten" : `${NUMBER[right]} of the ten`} right, with nothing to go on but the problems it practiced.`,
        answers: `The answer comes out at the rim. For ${example}, this network ${net.ask(start, plus) === (start + plus) % MONTHS ? "" : "wrongly "}says ${MONTH[net.ask(start, plus)]}.`,
    };
    for (const [part, text] of Object.entries(words)) {
        const node = $(`[data-part=${part}]`);
        node.hidden = !text;
        say(node, text ?? "");
    }
    answer.classList.toggle("errs", right < 10);        // keeps room for what it says about a wrong answer
}

/** The problem in the opening: one the network never practices, and what it makes of it so far. */
function report({ look, over, net }) {
    say(progress, `This wheel is a small neural network ${over ? "that just learned" : "learning"} to add months in your browser.`);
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
        const { x, y, R, L, neuron, month } = show.result.panes[i];
        sound.land(neuron?.k ?? 1 + mod(month, 6), x, Math.min(1, Math.max(R, L) * 3));
    }
    if (day > 0.3 !== risen && (risen = day > 0.3)) sound.sunrise();
    const dusk = Math.round(place.dusk * 50) / 50;
    if (dusk !== dim) sound.dusk(dim = dusk);
    const top = Math.round(turned / notch);
    if (top !== atTop && held) sound.month(mod(-top, MONTHS), 0.5);
    atTop = top;
}

/* Sound is on unless this visitor has turned it off, now or on an earlier visit. */
const remember = (on) => { try { on ? localStorage.removeItem("sound") : localStorage.setItem("sound", "off"); } catch { /* private browsing: it is asked again next time */ } };
let loud = true;
try { loud = localStorage.getItem("sound") !== "off"; } catch { /* as above */ }

const film = $("#film"), video = film.querySelector("video"), aloud = $("#aloud");
/** The hall sounds when it is wanted, there is a hall, and nobody is talking in the interview. */
function hum() {
    const on = loud && Boolean(stage) && !film.open;
    if (on !== sound.playing) on ? sound.start() : sound.stop();
}
$("#sound").ariaPressed = String(loud);
$("#sound").addEventListener("click", ({ currentTarget }) => {
    remember(loud = !loud);
    currentTarget.ariaPressed = String(loud);
    hum();
});
// No browser lets a page make a sound before the visitor has clicked, tapped or pressed a key. The first time they do, it starts.
const GESTURES = ["pointerup", "keydown"];
function wake() {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;      // Escape, for one, does not count
    for (const type of GESTURES) removeEventListener(type, wake);
    hum();
}
for (const type of GESTURES) addEventListener(type, wake);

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
    }
}
function watch() {
    film.showModal();
    if (sound.playing) hum();
    play();
}
// Without this script, or in a browser too old for it, the link opens the film itself.
if (film.showModal) $("#watch").addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    watch();
});
aloud.addEventListener("click", play);
video.addEventListener("playing", () => (aloud.hidden = true));       // started with its own controls
$("#leave").addEventListener("click", () => film.close());
film.addEventListener("click", ({ target }) => target === film && film.close());
film.addEventListener("close", () => {
    video.pause();
    if (location.hash === "#interview") history.replaceState(null, "", location.pathname + location.search);
    if (!navigator.userActivation || navigator.userActivation.hasBeenActive) hum();
});

/* ---------------- Asking it a sum, and turning the wheel ---------------- */

const menu = $(".menu"), from = $("#from"), add = $("#add"), answer = $("#answer"), grip = $(".grip"), tag = $(".tag");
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

const angle = (event) => Math.atan2(event.clientX - wheel.x, wheel.y - event.clientY);
/** The pane under the pointer, found in the wheel's own axes. */
function under(event) {
    const x = (event.clientX - wheel.x) / wheel.r, y = (wheel.y - event.clientY) / wheel.r, t = stage.turn, u = x * Math.cos(t) - y * Math.sin(t), v = x * Math.sin(t) + y * Math.cos(t);
    if (Math.hypot(u, v) > 1) return -1;
    let best = -1, least = 1.3;                     // near enough is good enough, above all for a finger
    stage.show.result?.panes.forEach((p, i) => {
        const dx = u - p.x, dy = v - p.y, c = Math.cos(p.angle), s = Math.sin(p.angle), far = Math.hypot((dx * c - dy * s) / p.R, (dx * s + dy * c) / (p.L || p.R));
        if (far < least && p.part !== "fill") [best, least] = [i, far];
    });
    return best;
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
    held = { finger: event.pointerId, angle: angle(event), turned: stage.turn, by: 0, x: event.clientX, y: event.clientY, moved: false };
    grip.setPointerCapture(event.pointerId);
    stage.turnTo(stage.turn, true);                 // it stops in the hand
});
grip.addEventListener("pointermove", (event) => {
    if (!held) return void (event.pointerType === "mouse" && point(event));
    if (!wheel || event.pointerId !== held.finger) return;
    const now = angle(event);
    held.by += mod(now - held.angle + Math.PI, Math.PI * 2) - Math.PI;
    held.angle = now;
    if (!held.moved && Math.hypot(event.clientX - held.x, event.clientY - held.y) < (event.pointerType === "mouse" ? 6 : 14)) return;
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
    const { panes } = stage.show.result, some = panes.filter((p) => p.part !== "fill"), pane = some[(picked += 19) % some.length], { x, y } = pane;
    point({ clientY: wheel.y - (y * Math.cos(stage.turn) - x * Math.sin(stage.turn)) * wheel.r }, panes.indexOf(pane));
    say($("#pane"), ` ${tag.textContent}`);
});

/* ---------------- Every frame ---------------- */

function each(state) {
    const { S, place, show, still, reading, wheel: seen, rest, speed } = state;
    if (!root.classList.contains("gl")) root.classList.add("gl");
    report(show);
    listen(state);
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
    if (show.over && finished !== show) {
        finished = show;
        if (kept.textContent) say(kept, `Window ${stage.seed.toLocaleString("en-US")} is ready.`);
        turn();                                     // its first answer, to the sum in the opening
    }
    if (!shown && !still && reading?.to === "ask" && reading.t > 0.6 && show.whole) {
        shown = true;                               // and once more beside the form, to show how it is asked
        turn();
    }
    if (waiting && stage.settled && show.whole && !held) {
        waiting = false;
        ask(!still);
    }
    if (said && show.answered) {                    // its words come when the light has reached the rim
        answer.innerHTML = said;
        said = "";
    }
    wheel = place.glued ? null : seen;
    // The menu steps aside while someone reads downward, and comes back when they turn around.
    if (S <= 200) menu.classList.remove("away");
    else if (Math.abs(speed) > 60) menu.classList.toggle("away", speed > 0);
    const [x, y, r] = wheel ? [wheel.x, wheel.y, wheel.r].map(Math.round) : [0, 0, 0], where = `${x} ${y} ${r}`;
    if (where !== grip.dataset.at) {
        grip.dataset.at = where;
        Object.assign(grip.style, { left: `${x - r}px`, top: `${y - r}px`, width: `${r * 2}px`, height: `${r * 2}px` });
    }
    grip.hidden = !wheel || !show.whole;
    // On a tall screen the words pass under the window, and each line dissolves as it gets there. They rest just clear of it.
    const L = $(".screen").offsetHeight, glassEnds = tallScreen.matches ? rest.y + rest.r : -1e4, line = S + readingLine(L);
    for (const b of blocks) {
        const cut = b.sinks ? Math.round(Math.min(b.height, Math.max(-14, glassEnds - b.top + S))) : -14;
        if (cut !== b.cut) {
            b.cut = cut;
            b.node.classList.toggle("cut", cut > -14);
            b.node.classList.toggle("gone", cut >= b.height);
            b.node.style.setProperty("--cut", `${cut}px`);
        }
        // Of the story, only the part the window is showing stands out.
        const dim = b.told && !still ? Math.round(Math.min(1, Math.max(0, (Math.abs(b.top + b.height / 2 - line) - b.height / 2) / L * 4 - 0.2)) * 20) / 20 : 0;
        if (dim !== b.dim) b.node.style.opacity = 1 - 0.25 * (b.dim = dim);
    }
    follow(S, L);
}

/* ---------------- Keeping a window ---------------- */

const kept = $("#kept"), fresh = () => 1 + crypto.getRandomValues(new Uint32Array(1))[0] % 999999;
let stage = null;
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
for (const id of ["#save", "#mine"]) $(id).addEventListener("click", save);
const sheet = matchMedia("(pointer: coarse)").matches && navigator.share;
if (sheet) say($("#link"), "Share it");
$("#link").addEventListener("click", async () => {
    const link = `${location.origin}/?window=${stage.seed}`;
    if (sheet) return void navigator.share({ title: document.title, url: link }).catch(() => {});
    say(kept, "");
    say(kept, await navigator.clipboard.writeText(link).then(() => "Link copied. It opens this same window.", () => link));
});

/* ---------------- Motion ---------------- */

const motion = $("#motion");
let moving = !calm.matches;
function setMotion(on) {
    moving = on;
    motion.ariaPressed = String(on);
    stage?.rest(!on);
}
motion.addEventListener("click", () => setMotion(!moving));
calm.addEventListener("change", () => setMotion(!calm.matches));

addEventListener("pointermove", (event) => event.pointerType === "mouse" && event.clientY < 100 && menu.classList.remove("away"), { passive: true });
const panel = $("#menu");
// A choice closes the menu, and so does a tap beside it, which then goes no further.
panel.addEventListener("click", ({ target, clientX: x, clientY: y }) => {
    const { left, right, top, bottom } = panel.getBoundingClientRect(), beside = target === panel && (x < left || x > right || y < top || y > bottom);
    if (beside || target.closest("a")) panel.hidePopover();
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
}

/* ---------------- Start ---------------- */

/** Without WebGL, or in a high-contrast theme, there is one still picture of a finished window, and plain words. */
function flat() {
    stage = wheel = held = null;
    grip.hidden = tag.hidden = true;
    root.classList.remove("gl");
    menu.classList.remove("away");
    hum();
    say(progress, "This wheel is a small neural network that learned to add months.");
    for (const { node } of blocks) { node.classList.remove("cut", "gone"); node.style.opacity = ""; }
    document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: "/css/flat.css?v=11", onload() { resume(); spot = null; } }));
}
const fonts = Promise.all([document.fonts.load('108px "Manufacturing Consent"'), document.fonts.load("18px Texturina")]).catch(() => {});
stage = matchMedia("(forced-colors: active)").matches ? null : createStage({ host: $(".hall"), headings: [...document.querySelectorAll("h1, h2")], fonts, measure, each, slow: () => setMotion(false), failed: flat });
if (stage) {
    report({});
    setMotion(moving);
    const asked = Number(new URLSearchParams(location.search).get("window"));
    grow(Number.isInteger(asked) && asked > 0 && asked < 1e6 ? asked : fresh());
    candles();                                      // some browsers put a half-written letter back after a reload
    new ResizeObserver(() => stage?.lay()).observe(document.body);
} else flat();
if (location.hash === "#interview" && film.showModal) watch();
