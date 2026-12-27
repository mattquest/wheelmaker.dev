import { expect, test } from "@playwright/test";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const later = (month, by) => MONTHS[(MONTHS.indexOf(month) + by) % 12];

/** Opens the page and waits for the network to finish learning. With motion off the finished window appears as soon as it has. */
const open = async (page, path = "/") => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await expect(page.locator("#progress")).toContainText("just learned to add months", { timeout: 30_000 });
};
const ask = (page) => page.locator("#ask");
const answer = (page) => ask(page).getByText(/The network says/);
/** Motion switches itself off on a computer that draws slowly. */
const move = async (page) => {
    const motion = page.getByRole("button", { name: "Motion" });
    await page.getByRole("button", { name: "Menu" }).click();
    if (await motion.getAttribute("aria-pressed") === "false") await motion.click();
    await page.keyboard.press("Escape");
};
const fill = async (page) => {
    await page.getByLabel("Name").fill("Alex Doe");
    await page.getByLabel("Email").fill("alex@example.com");
    await page.getByLabel("Message").fill("Hello, Matt!");
};
/** Picks a place from the menu, as someone would who knows where they are going. */
const visit = async (page, name) => {
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("navigation").getByRole("link", { name, exact: true }).click();
    await landed(page);
};
/** Waits until nobody is being flown anywhere. */
const landed = (page) => expect(page.locator("html")).not.toHaveClass(/flying/);

/** The middle of the element is on the screen, nothing is lying over it, and it has not dissolved under the window. */
const uncovered = (locator) =>
    locator.evaluate((node) => {
        const box = node.getBoundingClientRect(), x = box.left + Math.min(box.width / 2, 60), y = box.top + Math.min(box.height / 2, 30);
        const top = document.elementFromPoint(x, y), fading = node.closest(".cut");
        const dissolved = fading && y - fading.getBoundingClientRect().top < parseFloat(getComputedStyle(fading).getPropertyValue("--cut")) + 14;       // the last of it fades over 14 pixels
        return Boolean(top) && (node.contains(top) || top.contains(node)) && !top.closest(".grip") && !dissolved;
    });

/** Errors the page throws from now on. */
const watch = (page) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    return errors;
};
/** Waits until there is stained glass on the screen: a picture of it takes many times the bytes of a dark hall. */
const seeGlass = (page) =>
    expect.poll(async () => {
        const clip = await page.locator(".grip").boundingBox();
        return clip ? (await page.screenshot({ clip })).length / (clip.width * clip.height) : 0;
    }, { message: "bytes per pixel of the window" }).toBeGreaterThan(1);

test("the network answers every sum that starts in November", async ({ page }) => {
    await open(page, "/?window=40000");
    const form = ask(page);
    await form.getByLabel("Start in").selectOption("November");
    const from = Number((await form.getByText(/^plus/).textContent()).match(/\d+/));
    for (let by = from + 1; by <= from + 12; by++) {
        await form.getByRole("button", { name: "One month more" }).click();
        await expect(answer(page)).toHaveText(`November plus ${by % 12}. The network says ${later("November", by)}.`);
    }
});

test("a wheel turned by hand asks the sum that puts its answer at the top", async ({ page }) => {
    await open(page, "/?window=40000");
    const form = ask(page);
    await form.getByLabel("Start in").selectOption("January");
    await landed(page);
    await expect(answer(page)).toContainText("April");
    const grip = page.locator(".grip"), { width, height } = await grip.boundingBox();
    await grip.hover({ position: { x: width / 2, y: height * 0.15 } });         // once it stands still. Matt sits before its middle
    const wheel = await grip.boundingBox();
    const at = (turn) => [wheel.x + wheel.width * (0.5 + 0.35 * Math.sin(turn)), wheel.y + wheel.height * (0.5 - 0.35 * Math.cos(turn))];
    await page.mouse.move(...at(0));
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(...at((-Math.PI / 3) * (i / 10)));      // two months, anticlockwise
    await page.mouse.up();
    await expect(form.getByText("plus 5 months")).toBeVisible();
    await expect(answer(page)).toHaveText("January plus 5. The network says June.");
});

test("even half a turn of the wheel is too slow to flash", async ({ page }) => {
    await open(page, "/?window=40000");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await move(page);
    const start = ask(page).getByLabel("Start in");
    await start.selectOption("January");
    await expect(answer(page)).toContainText("January plus");
    const asked = Date.now();
    await start.selectOption("July");
    await expect(answer(page)).toContainText("July plus");
    expect(Date.now() - asked).toBeGreaterThan(3000);           // more than two seconds for the turn, and one for the light
});

test("a window's link opens the same window, and another number grows another", async ({ page, context }) => {
    // The story is told from the training run itself, so it is this window's fingerprint.
    const story = () => page.evaluate(() => {
        const at = (id) => document.getElementById(id), told = [];
        at("learn").click();
        while (!at("lesson").hidden) { told.push(at("step").textContent); at("next").click(); }
        return told.join(" ");
    });
    await open(page);
    await visit(page, "The window");
    const first = await story();
    expect(first).toMatch(/knowing nothing.*the year is a circle.*comes out at the rim/);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByRole("button", { name: "copy its link" }).click();
    await expect(page.getByText("Link copied")).toBeVisible();
    const link = await page.evaluate(() => navigator.clipboard.readText());

    await page.getByRole("button", { name: "Grow another" }).click();
    await expect(page.getByText(/^Window .* is ready\./)).toBeVisible();
    expect(await story()).not.toBe(first);
    const second = await story();
    await page.reload();                        // the address is of the window on the screen
    await expect(page.locator("#progress")).toContainText("just learned", { timeout: 30_000 });
    expect(await story()).toBe(second);

    await open(page, link);
    expect(await story()).toBe(first);
});

test("saving a picture hands over an image of the window", async ({ page }) => {
    await open(page, "/?window=40000");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save it" }).first().click();
    const file = await (await download).createReadStream();
    let size = 0;
    for await (const chunk of file) size += chunk.length;
    expect((await download).suggestedFilename()).toBe("wheel-window-40000.jpg");
    expect(size).toBeGreaterThan(100_000);
});

test("the window assembles while the network learns a sum it has never seen, and comes apart again beside its story", async ({ page }) => {
    await page.goto("/?window=40000");
    const caption = page.locator("#progress"), wheel = page.locator(".grip"), sum = page.locator("#question"), guess = page.locator("#guess");
    await move(page);
    await expect(caption).toContainText("learning to add months");
    await expect(caption).toContainText("just learned to add months", { timeout: 60_000 });
    const [, month, by] = (await sum.textContent()).match(/(\w+) plus (\d+)/);
    await expect(guess).toHaveText(later(month, Number(by)));
    await expect(answer(page)).toBeAttached();

    await visit(page, "The window");
    await expect(wheel).toBeVisible();
    await page.getByRole("button", { name: "How it learned" }).click();
    await expect(page.locator("#step")).toContainText("knowing nothing");
    await expect(wheel).toBeHidden();           // in pieces, so there is no wheel to turn
    const next = page.getByRole("button", { name: "Next" });
    while (await next.isVisible()) await next.click();
    await page.getByRole("button", { name: "Done" }).click();
    await expect(wheel).toBeVisible();
    await seeGlass(page);
});

test("a tap on the glass says what that pane does, and a button does the same without a pointer", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage(), about = page.locator(".tag");
    await open(page, "/?window=40000");
    const wheel = await page.locator(".grip").boundingBox();
    await page.touchscreen.tap(wheel.x + wheel.width / 2, wheel.y + wheel.height * 0.05);         // at the top of the rim
    await expect(about).toContainText("one of twelve answers");
    await visit(page, "The window");
    for (let i = 0; i < 12; i++) {              // on the rim, too
        await page.getByRole("button", { name: "pick a pane" }).tap();
        await expect(about).toBeVisible();
    }
    await expect(page.locator("#pane")).toContainText(await about.textContent());         // for reading aloud
    await page.keyboard.press("Escape");
    await expect(about).toBeHidden();
    await context.close();
});

test("the window comes back after the browser takes the graphics away", async ({ page }) => {
    await open(page, "/?window=40000");
    const lost = await page.evaluateHandle(() => {
        const canvas = document.querySelector(".hall canvas");
        canvas.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext();
        return canvas;
    });
    await expect.poll(() => page.evaluate((old) => {
        const canvas = document.querySelector(".hall canvas");                // none while the hall is being built again
        return Boolean(canvas) && canvas !== old && !canvas.getContext("webgl2").isContextLost();
    }, lost)).toBe(true);
    await seeGlass(page);
    await ask(page).getByRole("button", { name: "One month more" }).click();
    await expect(answer(page)).toBeVisible();
});

test("the window survives being translated by the browser", async ({ page }) => {
    const errors = watch(page);
    await open(page, "/?window=40000");
    await page.evaluate(() => {                 // Chrome's translator puts every piece of text in two elements of its own
        const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), found = [];
        while (texts.nextNode()) if (texts.currentNode.data.trim()) found.push(texts.currentNode);
        for (const text of found) {
            const [outer, inner] = [document.createElement("font"), document.createElement("font")];
            text.replaceWith(outer);
            outer.append(inner);
            inner.append(text);
        }
    });
    await page.setViewportSize({ width: 1200, height: 800 });       // so that everything is laid out again
    await seeGlass(page);
    expect(errors).toEqual([]);
});

const listen = (page) => page.addInitScript(() => {
    const Real = window.AudioContext;
    window.AudioContext = class extends Real { constructor(...options) { super(...options); window.heard = this; } };
});
const hall = (page) => page.evaluate(() => window.heard?.state ?? "none");

test("the page opens silent, and what its switch says holds for the rest of the browser session", async ({ page }) => {
    await listen(page);
    await open(page, "/?window=40000");
    const sound = page.getByRole("button", { name: "Sound" }), menu = page.getByRole("button", { name: "Menu" });
    await menu.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    expect(await hall(page)).toBe("none");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => hall(page)).toBe("running");

    await page.reload();
    await menu.click();                             // a browser may hold the sound back until the first click
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => hall(page)).toBe("running");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    await expect.poll(() => hall(page)).toBe("suspended");

    await page.reload();
    await menu.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    expect(await hall(page)).toBe("none");
});

/** The interview comes in two films: one for the hall, where Matt sits, and an ordinary one for everybody who has no hall or wants things to hold still. */
const ordinary = (page) => page.locator("#film video:not(#cutout)"), inHall = (page) => page.locator("#cutout");
const speaks = (video) => video.evaluate((v) => !v.paused && !v.muted && v.volume === 1 && v.currentTime > 0);

test("in the hall the viewer walks up to Matt for the interview, and back when it is over", async ({ page }) => {
    const errors = watch(page), film = inHall(page), top = page.getByRole("heading", { name: "Matt Rademacher" });
    await open(page, "/?window=40000");
    await move(page);
    await page.getByRole("link", { name: "Watch the interview" }).click();
    await expect.poll(() => speaks(film)).toBe(true);
    await expect(ordinary(page)).toBeHidden();
    await expect(page.getByRole("main")).toHaveCSS("opacity", "0");
    await page.getByRole("button", { name: "Pause" }).click();
    expect(await film.evaluate((v) => v.paused)).toBe(true);
    await film.evaluate((v) => (v.currentTime = 2));
    await expect(page.getByText("“Do you write code?”")).toBeVisible();
    await page.getByRole("button", { name: "Play" }).click();
    await expect.poll(() => speaks(film)).toBe(true);
    await film.evaluate((v) => (v.currentTime = v.duration - 0.3));
    await expect(page.locator("#film")).toBeHidden();
    await expect(page.locator("html")).not.toHaveClass(/filming/);
    expect(await uncovered(top)).toBe(true);

    // They can be asked in person as well, and nobody has to hear them out.
    await page.locator(".guest").click();
    await expect.poll(() => speaks(film)).toBe(true);
    expect(await film.evaluate((v) => v.currentTime)).toBeLessThan(30);           // from the beginning
    await page.keyboard.press("Escape");
    await expect(page.locator("html")).not.toHaveClass(/filming/);
    expect(await film.evaluate((v) => v.paused)).toBe(true);
    expect(errors).toEqual([]);
});

test("where the film for the hall cannot be played, the ordinary one is", async ({ page }) => {
    await page.route("**/cutout.{mp4,webm}", (route) => route.abort());
    await open(page, "/?window=40000");
    await move(page);
    await page.getByRole("link", { name: "Watch the interview" }).click();
    await expect.poll(() => speaks(ordinary(page))).toBe(true);
    await expect(page.locator("html")).not.toHaveClass(/filming/);
});

test("quick or impatient taps do not stop the interview before it has begun", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage(), touch = await context.newCDPSession(page), film = inHall(page);
    let arrive;
    const loaded = new Promise((done) => (arrive = done));
    await page.route("**/cutout.{mp4,webm}", async (route) => { await loaded; await route.continue(); });
    await open(page, "/?window=40000");
    await move(page);
    await page.evaluate(() => { window.taps = 0; addEventListener("click", () => window.taps++, true); });
    const { x, y, width, height } = await page.getByRole("link", { name: "Watch the interview" }).boundingBox();
    const tap = async () => {
        await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x + width / 3, y: y + height / 2 }] });
        await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    const goesOn = async (taps) => {
        await expect.poll(() => page.evaluate(() => window.taps)).toBe(taps);
        expect(await film.evaluate((v) => v.paused)).toBe(false);
    };
    await tap();
    await tap();                                    // Pause and Close have come up under the finger by now
    await goesOn(2);
    await page.waitForTimeout(1000);
    await tap();
    await goesOn(3);
    arrive();
    await expect.poll(() => speaks(film)).toBe(true);
    await context.close();
});

test("the interview is always heard, with the hall quiet, and leaves the sound switch as it was", async ({ page }) => {
    await listen(page);
    await open(page, "/?window=40000");
    const video = ordinary(page), sound = page.getByRole("button", { name: "Sound" }), menu = page.getByRole("button", { name: "Menu" });
    const interview = async (during) => {
        await page.getByRole("link", { name: "Watch the interview" }).click();
        await expect.poll(() => speaks(video)).toBe(true);
        await expect(page.getByRole("button", { name: "Play with sound" })).toBeHidden();
        await expect.poll(() => hall(page)).toBe(during);
        await page.getByRole("button", { name: "Close" }).click();
        await expect(video).toBeHidden();
        expect(await video.evaluate((v) => v.paused)).toBe(true);
        await menu.click();
    };
    await interview("none");
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    expect(await hall(page)).toBe("none");
    await sound.click();
    await expect.poll(() => hall(page)).toBe("running");
    await page.keyboard.press("Escape");
    await interview("suspended");
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => hall(page)).toBe("running");
});

test("a window too small for the doors has a button for the interview under the first words", async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await open(page, "/?window=40000");
    await expect(page.locator("#places")).toBeHidden();
    await page.getByRole("link", { name: "Watch the interview" }).click();
    await expect.poll(() => speaks(ordinary(page))).toBe(true);
});

test("a link straight to the interview never plays it muted: where the browser refuses, a button starts it", async ({ page }) => {
    await page.addInitScript(() => {            // what a browser does before the first click
        const { play } = HTMLMediaElement.prototype;
        HTMLMediaElement.prototype.play = function () { return navigator.userActivation.hasBeenActive ? play.call(this) : Promise.reject(new DOMException("", "NotAllowedError")); };
    });
    await page.goto("/#interview");
    const start = page.getByRole("button", { name: "Play with sound" });
    await expect(start).toBeFocused();
    await start.click();
    await expect.poll(() => speaks(ordinary(page))).toBe(true);
    await expect(start).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(page.locator("#film")).toBeHidden();
    await expect.poll(() => new URL(page.url()).hash).toBe("");
});

const without = (name) => (page) => page.route(`**/${name}*`, (route) => route.abort());
for (const [name, lose] of [
    ["WebGL", (page) => page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; })],
    ["a graphics driver that takes the shaders", (page) => page.addInitScript(() => {
        const { getProgramParameter } = WebGL2RenderingContext.prototype;
        WebGL2RenderingContext.prototype.getProgramParameter = function (program, name) { return name !== this.LINK_STATUS && getProgramParameter.call(this, program, name); };
    })],
    ["part of the drawing code", without("scene.js")],
    ["the training code", without("worker.js")],
    ["colors of its own", (page) => page.emulateMedia({ forcedColors: "active" })],
    ["JavaScript", null],
]) {
    test(`without ${name} the page is a picture and plain words, with no dead controls`, async ({ browser, baseURL }) => {
        const context = await browser.newContext({ baseURL, javaScriptEnabled: Boolean(lose) });
        const page = await context.newPage();
        await lose?.(page);
        const picture = page.waitForResponse("**/hall.jpg");
        await page.goto("/");
        expect((await picture).ok()).toBe(true);
        await expect(page.getByRole("heading", { name: "Matt Rademacher" })).toBeVisible();
        await expect(page.getByRole("heading", { name: "The work" })).toBeVisible();
        await expect(page.locator(".stone").first()).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");         // nobody else would draw what these dark letters are cut into
        for (const control of ["Grow another", "One month more", "Save it"]) await expect(page.getByRole("button", { name: control })).toHaveCount(0);

        // The server answers a script in JSON, and sends a plain form back to the page.
        await page.route("**/contact", async (route) => {
            const { accept } = await route.request().allHeaders();
            return route.fulfill(accept.includes("application/json") ? { json: { status: "ok" } } : { status: 303, headers: { Location: "/#letter-sent" } });
        });
        await fill(page);
        await page.getByRole("button", { name: "Send message" }).click();
        await expect(page.getByText("Message sent.").filter({ visible: true })).toBeVisible();
        await context.close();
    });
}

test("the name stays readable if the training code fails while the fonts are still on their way", async ({ page }) => {
    const late = (ms, end) => async (route) => { await new Promise((done) => setTimeout(done, ms)); await route[end](); };
    await page.route("**/worker.js*", late(1500, "abort"));
    await page.route("**/fonts/*", late(3000, "continue"));
    const font = page.waitForResponse("**/fonts/*");
    await page.goto("/");
    await (await font).finished();
    await page.waitForTimeout(1000);            // if the hall were put up after all, it would be now, and would make the letters see-through to gild them
    await expect(page.getByRole("heading", { name: "Matt Rademacher" })).not.toHaveCSS("color", "rgba(0, 0, 0, 0)");
    await expect(page.locator(".hall canvas")).toHaveCount(0);
});

for (const [device, viewport] of Object.entries({
    phone: { width: 390, height: 664 },
    "small phone": { width: 320, height: 568 },
    tablet: { width: 820, height: 1180 },
    laptop: { width: 1280, height: 720 },
    "phone on its side": { width: 667, height: 375 },
    "laptop enlarged four times": { width: 320, height: 256 },
})) {
    test(`on a ${device} every menu link lands on its heading, and nothing spills sideways`, async ({ page }) => {
        await page.setViewportSize(viewport);
        const errors = watch(page);
        await open(page);
        for (const [link, heading] of [["Contact", "Write to me"], ["Experience", "I was a founder first"], ["The work", "The work"], ["The window", "How the window works"], ["The start", "Matt Rademacher"]]) {
            await visit(page, link);
            await expect.poll(() => uncovered(page.getByRole("heading", { name: heading, exact: true })), { message: link }).toBe(true);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
        expect(errors).toEqual([]);
    });
}

for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 664 }]) {
    test(`tabbing never leaves the focused control hidden at ${viewport.width} pixels`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await open(page);
        for (const key of ["Tab", "Shift+Tab"]) {
            const names = new Set();
            if (key === "Shift+Tab") await page.getByRole("button", { name: "Send message" }).focus();
            for (let i = 0; i < 40; i++) {
                await page.keyboard.press(key);
                const focused = page.locator(":focus");
                if (!(await focused.count())) break;
                await expect.poll(() => uncovered(focused), { message: `${key} ${i}: ${await focused.evaluate((n) => n.outerHTML.slice(0, 90))}` }).toBe(true);
                names.add(await focused.evaluate((n) => n.textContent.trim() || n.name));
            }
            const door = key === "Tab" ? "Get in touch" : "Contact";           // the doors of the opening stay there, and those of the next place come along
            expect([...names]).toEqual(expect.arrayContaining([viewport.width > 700 ? door : "Menu", "Grow another", "message"]));
        }
    });
}

test("the menu closes when someone leaves it, and only then", async ({ page }) => {
    await open(page);
    const menu = page.getByRole("button", { name: "Menu" }), motion = page.getByRole("button", { name: "Motion" });
    await menu.press("Enter");
    const { x, y, height } = await page.locator("#menu").boundingBox(), button = await menu.boundingBox();
    await page.mouse.click(x + 8, y + height / 2);              // on its own edge
    await expect(motion).toBeVisible();
    await page.mouse.click(x - 60, y + height / 2);             // beside it
    await expect(motion).toBeHidden();
    for (const open of [true, false]) {                         // its button, pressed twice
        await page.mouse.click(button.x + button.width / 2, button.y + button.height / 2);
        await expect(motion).toBeVisible({ visible: open });
    }
    await menu.press("Enter");
    await motion.focus();
    await page.keyboard.press("Tab");
    await expect(motion).toBeHidden();
    await menu.press("Enter");
    await expect(motion).toBeVisible();
    await page.keyboard.press("Shift+Tab");
    await expect(motion).toBeHidden();
});

test("on a phone nothing below the answer moves when the answer changes", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await open(page, "/?window=5692");
    await ask(page).getByLabel("Start in").selectOption("March");       // this network gets March plus 9 wrong, and owns up to it in more words
    const more = page.getByRole("button", { name: "One month more" }), below = page.getByRole("button", { name: "pick a pane" }), gaps = new Set();
    for (let i = 0; i < 12; i++) {
        await more.click();
        await expect(answer(page)).toBeVisible();
        gaps.add(Math.round((await below.boundingBox()).y - (await more.boundingBox()).y));
    }
    expect([...gaps]).toHaveLength(1);
});

test("held down on the + button, Enter adds one month and an arrow still leads back", async ({ page }) => {
    await open(page, "/?window=40000");
    const more = page.getByRole("button", { name: "One month more" }), sum = ask(page).getByText(/^plus/);
    const hold = async (key) => { for (let i = 0; i < 10; i++) await page.keyboard.down(key); await page.keyboard.up(key); };
    await more.focus();
    const before = Number((await sum.textContent()).match(/\d+/));
    await hold("Enter");
    await expect(sum).toContainText(`plus ${(before + 1) % 12} `);
    await hold("ArrowUp");                      // one place back, however long it is held
    await expect.poll(() => uncovered(page.getByRole("heading", { name: "I was a founder first" }))).toBe(true);
});

test("text doubled in the browser's settings is larger here too, and still fits a small phone", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page);
    const size = () => page.locator(".lead").evaluate((node) => parseFloat(getComputedStyle(node).fontSize)), before = await size();
    await page.addStyleTag({ content: "html { font-size: 200%; }" });
    expect(await size()).toBeGreaterThan(before * 1.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("the page talks to nobody but its own server and sets no cookies", async ({ page, context, baseURL }) => {
    const hosts = new Set();
    page.on("request", (request) => /^http/.test(request.url()) && hosts.add(new URL(request.url()).host));
    await open(page);
    await page.keyboard.press("End");
    expect([...hosts]).toEqual([new URL(baseURL).host]);
    expect(await context.cookies()).toEqual([]);
});

test.describe("contact form", () => {
    const status = (page) => page.locator("#contact").getByRole("status");

    test("asks for what is missing and sends nothing", async ({ page }) => {
        let sent = 0;
        await page.route("**/contact", (route) => (sent++, route.abort()));
        await open(page);
        await page.getByLabel("Name").fill("   ");
        await page.getByLabel("Email").fill("alex@example");
        await page.getByRole("button", { name: "Send message" }).click();
        await expect(page.getByLabel("Name")).toBeFocused();
        await expect(page.getByLabel("Email")).toHaveAccessibleDescription(/email address/);
        await expect(page.getByLabel("Message")).toHaveAccessibleDescription(/message/);
        expect(sent).toBe(0);
    });

    test("sends what was typed and says so", async ({ page }) => {
        let body;
        await page.route("**/contact", (route) => {
            body = route.request().postDataJSON();
            return route.fulfill({ json: { status: "ok" } });
        });
        await open(page);
        await fill(page);
        await expect(status(page)).toHaveCount(1);              // there before it speaks, or a screen reader would miss it
        await page.getByRole("button", { name: "Send message" }).click();
        await expect(status(page)).toContainText("Message sent");
        expect(body).toMatchObject({ name: "Alex Doe", email: "alex@example.com", message: "Hello, Matt!", website: "" });
        await expect(page.getByLabel("Message")).toHaveValue("");
    });

    test("puts what the server refuses beside the right box", async ({ page }) => {
        await page.route("**/contact", (route) => route.fulfill({ status: 422, json: { status: "error", errors: { email: ["That address looks wrong."] } } }));
        await open(page);
        await fill(page);
        await page.getByRole("button", { name: "Send message" }).click();
        await expect(page.getByLabel("Email")).toBeFocused();
        await expect(page.getByLabel("Email")).toHaveAccessibleDescription("That address looks wrong.");
        await expect(page.getByLabel("Message")).toHaveValue("Hello, Matt!");
    });

    test("keeps the message when the server refuses it", async ({ page }) => {
        await page.route("**/contact", (route) => route.fulfill({ status: 429, json: { status: "error", message: "Too many messages right now." } }));
        await open(page);
        await fill(page);
        await page.getByRole("button", { name: "Send message" }).click();
        await expect(status(page)).toContainText("Too many messages");
        await expect(page.getByLabel("Message")).toHaveValue("Hello, Matt!");
    });
});

const place = (page) => page.locator("html").getAttribute("data-here");
/** What a trackpad sends for one flick: a push that goes on and on, fading. */
const flick = (page, way) => page.evaluate(async (way) => {
    const start = performance.now();
    for (let i = 0, by = 90; i < 60; i++, by = Math.max(1, by * 0.93)) {
        const push = new WheelEvent("wheel", { deltaY: way * by, bubbles: true, cancelable: true });
        Object.defineProperty(push, "timeStamp", { value: start + i * 16 });        // when it left the trackpad, however busy the page is
        document.body.dispatchEvent(push);
        await new Promise((done) => setTimeout(done, 16));
    }
}, way);

test("the interview is the first door in the opening, and the others lead through the page", async ({ page }) => {
    await open(page);
    const doors = page.getByRole("group", { name: "Where to next" }).getByRole("button"), interview = page.getByRole("link", { name: "Watch the interview" });
    await expect(interview).toBeVisible();
    await expect(doors).toHaveText(["The work"]);
    for (const [door, heading] of [["The work", "The work"], ["Experience", "I was a founder first"], ["The window", "How the window works"], ["Contact", "Write to me"]]) {
        await expect(doors.first()).toHaveText(door);
        await doors.first().click();
        await landed(page);
        await expect.poll(() => uncovered(page.getByRole("heading", { name: heading, exact: true })), { message: door }).toBe(true);
        await expect(interview).toBeHidden();
    }
    await page.goBack();
    await expect.poll(() => place(page)).toBe("window");
});

for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
    test(`every other place has a way back to the start in its corner at ${viewport.width} pixels`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await open(page);
        const back = page.getByRole("link", { name: "Back to the start" });
        await expect(back).toBeHidden();
        for (const name of ["The work", "Experience", "The window", "Contact"]) {
            await visit(page, name);
            await expect.poll(() => uncovered(back), { message: name }).toBe(true);
            await back.click();
            await landed(page);
            await expect.poll(() => place(page)).toBe("top");
            await expect(back).toBeHidden();
        }
        expect(new URL(page.url()).hash).toBe("");
    });
}

test("the words of the opening wait for the window, but not for long, and not where things hold still", async ({ page }) => {
    const words = [".lead", ".caption", "#watch", ".menu"].map((some) => page.locator(some));
    await page.goto("/", { waitUntil: "commit" });
    for (const some of words) await expect(some).toHaveCSS("opacity", "0");
    await page.keyboard.press("Shift");
    for (const some of words) await expect(some).toHaveCSS("opacity", "1");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/", { waitUntil: "commit" });
    for (const some of words) expect(await some.evaluate((node) => getComputedStyle(node).opacity)).toBe("1");
});

for (const [width, height] of [[1440, 900], [1280, 720], [1366, 650], [1024, 768], [1024, 700], [1280, 600], [880, 720], [768, 840], [390, 844], [375, 812], [344, 720], [360, 640], [844, 390], [800, 450], [480, 320], [320, 568]]) {
    test(`nothing in the opening lies over anything else at ${width} by ${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await open(page, "/?window=40000");
        const laid = await page.evaluate(() => {
            const things = [...document.querySelectorAll(".hero h1, .hero .lead, .hero .caption, .doors .btn, .menu")].filter((node) => node.checkVisibility());
            return things.flatMap((node) => {
                const is = node.textContent.trim().slice(0, 30), range = document.createRange(), door = node.closest(".doors");
                range.selectNodeContents(node);
                // A door is as large as it looks. Of a text every line counts, without the room above and below its letters.
                return (door ? [node.getBoundingClientRect()] : [...range.getClientRects()]).map(({ left, right, top, bottom, height }) => {
                    const room = door ? 0 : height * 0.2;
                    return { is, left, right, top: top + room, bottom: bottom - room };
                });
            });
        });
        expect([...new Set(laid.map(({ is }) => is))]).toEqual(expect.arrayContaining(["Matt Rademacher", "Watch the interview", "Menu"]));
        for (const a of laid) {
            expect(a.left >= 0 && a.top >= 0 && a.right <= width && a.bottom <= height, `${a.is} within the window`).toBe(true);
            for (const b of laid) if (a.is !== b.is) expect(a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom, `${a.is} over ${b.is}`).toBe(false);
        }
    });
}

test("the menu opens the interview from anywhere, and closing it leads back there", async ({ page }) => {
    await open(page);
    await visit(page, "Experience");
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("navigation").getByRole("link", { name: "The interview" }).click();
    await expect.poll(() => speaks(ordinary(page))).toBe(true);
    await expect(page.getByRole("navigation")).toBeHidden();
    await page.getByRole("button", { name: "Close" }).click();
    await expect.poll(() => uncovered(page.getByRole("heading", { name: "I was a founder first" }))).toBe(true);
});

test("one flick, one notch or one key goes one place on", async ({ page }) => {
    await open(page);
    await flick(page, 1);
    await expect.poll(() => place(page)).toBe("work");
    await page.mouse.move(700, 300);
    await page.waitForTimeout(700);
    await page.mouse.wheel(0, 100);
    await expect.poll(() => place(page)).toBe("founder");
    await page.waitForTimeout(700);
    await page.keyboard.press("Space");
    await expect.poll(() => place(page)).toBe("window");
    await page.waitForTimeout(400);
    await flick(page, -1);
    await expect.poll(() => place(page)).toBe("founder");
    await page.keyboard.press("End");
    await expect.poll(() => place(page)).toBe("contact");
});

test("a swipe goes to the next place, also when it starts on the wheel", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage(), touch = await context.newCDPSession(page);
    await open(page, "/?window=40000");
    const swipe = async (from, to) => {
        await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 120, y: from }] });
        for (let i = 1; i <= 8; i++) await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 120, y: from + (to - from) * i / 8 }] });
        await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    await swipe(250, 60);
    await expect.poll(() => place(page)).toBe("work");
    await swipe(300, 600);
    await expect.poll(() => place(page)).toBe("top");
    await context.close();
});

test("the résumé button hands over the PDF", async ({ page }) => {
    await open(page);
    const answer = page.waitForResponse((response) => response.url().endsWith("/MattRademacher.pdf"));
    await page.getByRole("button", { name: "Read my résumé" }).first().click();
    expect((await answer).headers()["content-type"]).toBe("application/pdf");
});

test("a phone opens on a name, one line and one button, and keeps the résumé in the menu", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    const hero = page.locator("#top"), resume = page.getByRole("button", { name: "Résumé", exact: true });
    await expect(hero.locator(".lead")).toHaveText("I lead AI product engineering at a big tech company.", { useInnerText: true });
    await expect(hero.locator("a:visible, button:visible")).toHaveCount(0);
    await expect(page.locator(".guest")).toBeVisible();         // no words stand in front of Matt
    await page.getByRole("button", { name: "Menu" }).click();
    const [download] = await Promise.all([page.waitForEvent("download"), resume.click()]);
    expect(download.suggestedFilename()).toMatch(/\.pdf$/);
    await expect(resume).toBeHidden();
});

test("an address that leads nowhere says so and leads home", async ({ page }) => {
    const response = await page.goto("/no-such-page");
    expect(response.status()).toBe(404);
    await page.getByRole("link", { name: "Go to Matt Rademacher’s page" }).click();
    await expect(page.getByRole("heading", { name: "Matt Rademacher" })).toBeVisible();
});

test("search engines may list the page under one address, but not the one for missing pages", async ({ page }) => {
    await page.goto("/?window=40000");
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://wheelmaker.dev/");
    await page.goto("/no-such-page");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
});
