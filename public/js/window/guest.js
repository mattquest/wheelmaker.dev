// The one who is interviewed. They sit under the wheel all day and wait. When someone asks for the interview they talk, and the viewer walks up to listen.
// It is film of a real person, cut out of its background: each frame holds the colors on its left half and how solid each point is on its right.
const COMES = 2.8, LEAVES = 2.4;             // seconds for the way there, and back
const HALFWAY = 0.55;                        // where someone who was elsewhere joins that way
const BLINK = 0.12;                          // on a tall screen the light goes out in the middle of it, for this share of the way on either side
const CUE = 34.85;                           // seconds into the interview: the light breaks here
const clamp = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };

/** Where the replay of the window stands behind them, in seconds of the opening. The glass is in the air for the first question, flies home little by little, and is whole on the cue. */
const replay = (t) => (t < 3 ? mix(0.35, 0.7, t / 3) : t < CUE - 0.1 ? mix(0.7, 4.75, (t - 3) / (CUE - 3.1)) : 4.75 + t - CUE + 0.1);

/** Says when a film has a picture that nobody has taken yet, and which moment it shows. */
function reel(film) {
    const own = { film, at: 0, fresh: false, take: () => (own.fresh ? !(own.fresh = false) : false) };
    if (film.requestVideoFrameCallback) film.requestVideoFrameCallback(function next(_, { mediaTime }) { own.at = mediaTime; own.fresh = true; film.requestVideoFrameCallback(next); });
    else own.take = () => film.readyState > 1 && film.currentTime !== own.at && ((own.at = film.currentTime), true);
    return own;
}

/** `host` takes in the quiet film, `still` is its first picture, `quiet` lists the files it comes in, and `film` is the interview itself. */
export function createGuest({ host, still, quiet, film }) {
    const talk = reel(film), picture = new Image();
    let sitting = null, near = 0, talks = 0, speaking = false, called = false, here = false, curtain = 1, dip = 1, shown = false, first = false;
    picture.src = still;
    picture.decode().then(() => (first = true)).catch(() => {});

    return {
        /** How far the viewer has come, whether they are there at all, how much of the talking picture shows, and how light it is: it goes dark for a moment when they come from elsewhere. */
        get near() { return ease(near); },
        get here() { return here; },
        get talks() { return talks; },
        get curtain() { return curtain * dip; },
        /** The moment of the interview that is on the screen. A frame's time may be cut off just short of the shot it opens. */
        get at() { return talk.at + 0.004; },
        get window() { return replay(talk.at); },
        /** Whether the interview is on. Once it is over the window behind them needs no more waiting for what they say. */
        get asked() { return called; },
        /** Whether there is a picture of them to show. */
        get seen() { return shown; },
        /** Whether anything is under way that has to be drawn. */
        get busy() { return first || called !== here || (here && (near < 1 || !film.paused)) || curtain < 1 || (talks > 0 && talks < 1); },
        /** Asks for the interview, or lets them go back to waiting. */
        call(on) {
            called = on;
            if (!on) return;
            talk.at = 0;
            talk.fresh = speaking = false;
        },
        /** They wait on film too, wherever they are seen while they do. `hold` stops it where it is. */
        wait(hold) {
            hold ||= talks === 1;
            if (!sitting && !hold) {
                const reeling = Object.assign(document.createElement("video"), { muted: true, loop: true, playsInline: true, preload: "auto" });
                reeling.append(...quiet.map(([src, type]) => Object.assign(document.createElement("source"), { src, type })));
                host.append(reeling);
                sitting = reel(reeling);
            }
            const reeling = sitting?.film;
            if (reeling && reeling.paused !== hold) hold ? reeling.pause() : reeling.play().catch(() => {});       // a phone that saves power says no, and the still picture stays
        },
        /** `home` says that the viewer stands in the opening, from where they can walk up. `moves` says that the desk stands elsewhere for the interview. */
        step(dt, home, moves) {
            const away = called ? !here && !home : here && !home && near < HALFWAY;
            curtain = clamp(curtain + (away ? -dt / 0.25 : dt / 0.45));
            if (away ? !curtain : called && !here) { here = called; near = called && !home ? HALFWAY : 0; }
            if (here) near = clamp(near + (called ? dt / COMES : -dt / LEAVES));
            if (here && !called && !near) here = false;
            dip = here && moves ? ease(Math.abs(near - 0.5) / BLINK) : 1;
            talks = clamp(talks + (called ? Number(speaking) : -1) * dt / 0.4);
        },
        /** Hands new pictures to the graphics card. All of them, if it is another card than last time. */
        feed(scene, anew) {
            if (first || (anew && picture.complete && picture.naturalWidth)) { scene.setPlate("quiet", picture); shown = true; first = false; }
            if (sitting?.take() && !talks) scene.setPlate("quiet", sitting.film);
            if (talk.take() || (anew && film.readyState > 1)) { scene.setPlate("film", film); speaking = true; }
        },
    };
}
