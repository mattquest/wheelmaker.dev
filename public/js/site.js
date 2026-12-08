/* wheelmaker.dev — Calibre WM-26 controller, scroll choreography, spotlight & forms. */
import { CALIBRE_LAYERS, initCalibre } from "./calibre.js?v=6";

const yearEl = document.getElementById("year");
if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
}

const prefersReducedMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ==================== 3D CALIBRE ORCHESTRATION ==================== */

const calibreCanvas = document.getElementById("calibreCanvas");
if (calibreCanvas) {
    const hudModeLabel = document.getElementById("hudModeLabel");
    const hudBeat = document.getElementById("hudBeat");
    const hudAngle = document.getElementById("hudAngle");
    const hudExplodePct = document.getElementById("hudExplodePct");
    const explodeSlider = document.getElementById("explodeSlider");
    const toggleExplodeBtn = document.getElementById("toggleExplodeBtn");
    const explodeCta = document.getElementById("explodeCta");
    const playPauseBtn = document.getElementById("playPauseBtn");
    const playPauseLabel = document.getElementById("playPauseLabel");
    const calloutSvg = document.getElementById("calloutSvg");
    const calloutPinsWrap = document.getElementById("calloutPins");
    const webglFallback = document.getElementById("webglFallback");
    const anatomyTrack = document.getElementById("anatomy");
    const stageSection = document.getElementById("stageSection");
    const layerCardsWrap = document.getElementById("layerCards");
    const layerCards = Array.from(document.querySelectorAll(".layer-card[data-layer]"));
    const layerTabs = Array.from(document.querySelectorAll(".layer-tab[data-layer-tab]"));
    const stageActivePill = document.getElementById("stageActivePill");
    const stageActiveCode = document.getElementById("stageActiveCode");
    const stageActiveName = document.getElementById("stageActiveName");
    const speedBtns = Array.from(document.querySelectorAll("[data-speed]"));
    const presetBtns = Array.from(document.querySelectorAll("[data-preset]"));

    const layerById = new Map(CALIBRE_LAYERS.map((l) => [l.id, l]));
    const isMobileLayout = () => window.innerWidth <= 1080;

    let manualOverride = false;
    let activeLayerId = 0;

    // Build interactive 2D projected callout pins & SVG leader lines for layers 1..6
    const pinMap = new Map();
    const lineMap = new Map();
    const dotMap = new Map();
    const SVG_NS = "http://www.w3.org/2000/svg";

    if (calloutPinsWrap && calloutSvg) {
        for (const layer of CALIBRE_LAYERS) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "callout-pin";
            btn.dataset.layer = String(layer.id);
            btn.innerHTML = `<span class="pin-code">${layer.code}</span><span>${layer.short || layer.discipline}</span>`;
            calloutPinsWrap.appendChild(btn);
            pinMap.set(layer.id, btn);

            const line = document.createElementNS(SVG_NS, "line");
            line.setAttribute("stroke", "rgba(224,122,71,0.52)");
            line.setAttribute("stroke-width", "1");
            line.setAttribute("opacity", "0");
            calloutSvg.appendChild(line);
            lineMap.set(layer.id, line);

            const dot = document.createElementNS(SVG_NS, "circle");
            dot.setAttribute("r", "3");
            dot.setAttribute("fill", "#f29868");
            dot.setAttribute("opacity", "0");
            calloutSvg.appendChild(dot);
            dotMap.set(layer.id, dot);
        }
    }

    const syncControlsUI = (explodeVal) => {
        const pct = Math.round(explodeVal * 100);
        if (explodeSlider && document.activeElement !== explodeSlider) {
            explodeSlider.value = String(pct);
        }
        if (hudExplodePct) hudExplodePct.textContent = `${pct}%`;
        if (hudModeLabel) {
            hudModeLabel.textContent =
                pct < 12 ? "ASSEMBLED" : pct > 85 ? "EXPLODED" : "SEPARATING";
        }
        if (toggleExplodeBtn) {
            toggleExplodeBtn.textContent = pct >= 50 ? "Assemble" : "Explode";
        }
    };

    const setActiveLayerUI = (layerId) => {
        activeLayerId = layerId;
        for (const card of layerCards) {
            card.classList.toggle("is-active", Number(card.dataset.layer) === layerId);
        }
        for (const tab of layerTabs) {
            const active = Number(tab.dataset.layerTab) === layerId;
            tab.classList.toggle("is-active", active);
            tab.setAttribute("aria-selected", active ? "true" : "false");
        }
        for (const [id, pin] of pinMap.entries()) {
            pin.classList.toggle("is-active", id === layerId);
        }
        if (stageActivePill) {
            const info = layerById.get(layerId);
            if (info) {
                if (stageActiveCode) stageActiveCode.textContent = info.code;
                if (stageActiveName) stageActiveName.textContent = info.discipline;
                stageActivePill.hidden = false;
            } else {
                stageActivePill.hidden = true;
            }
        }
    };

    const calibre = initCalibre(calibreCanvas, {
        onFrame({ explode, beatHz, balanceDeg, projected, width, height }) {
            if (hudBeat) hudBeat.textContent = beatHz > 0 ? `${beatHz.toFixed(1)} BPS` : "PAUSED";
            if (hudAngle) {
                const sign = balanceDeg >= 0 ? "+" : "-";
                hudAngle.textContent = `${sign}${Math.abs(Math.round(balanceDeg)).toString().padStart(3, "0")}°`;
            }
            syncControlsUI(explode);

            // Project CAD leader lines cleanly when exploded past 38%
            const showPins = explode > 0.38 && width >= 460;
            const pinAlpha = showPins ? Math.min(1, (explode - 0.38) / 0.32) : 0;

            if (calloutSvg) {
                calloutSvg.setAttribute("viewBox", `0 0 ${width} ${height}`);
            }

            // Place pins cleanly on alternating left/right edges sorted top-to-bottom (L-06 top -> L-01 bottom)
            const topY = 74;
            const bottomY = Math.max(topY + 200, height - 156);
            const spanY = bottomY - topY;

            for (const p of projected) {
                const pin = pinMap.get(p.id);
                const line = lineMap.get(p.id);
                const dot = dotMap.get(p.id);
                if (!pin || !line || !dot) continue;

                const show = showPins && p.visible;
                pin.classList.toggle("is-visible", show);

                if (!show) {
                    line.setAttribute("opacity", "0");
                    dot.setAttribute("opacity", "0");
                    continue;
                }

                // Rank 0 (L-06 top) -> 5 (L-01 bottom)
                const rank = 6 - p.id;
                const isRight = p.id % 2 === 1;
                const labelY = topY + (rank / 5) * spanY;
                const pinW = pin.offsetWidth || 138;
                const pinX = isRight ? width - pinW - 18 : 18;
                const attachX = isRight ? pinX - 4 : pinX + pinW + 4;

                pin.style.transform = `translate3d(${Math.round(pinX)}px, ${Math.round(labelY - 12)}px, 0)`;
                pin.style.opacity = String(
                    activeLayerId === 0 || activeLayerId === p.id ? pinAlpha : pinAlpha * 0.72
                );

                const isHighlighted = activeLayerId === p.id;
                line.setAttribute("x1", p.x.toFixed(1));
                line.setAttribute("y1", p.y.toFixed(1));
                line.setAttribute("x2", attachX.toFixed(1));
                line.setAttribute("y2", labelY.toFixed(1));
                line.setAttribute(
                    "stroke",
                    isHighlighted ? "rgba(242,152,104,0.92)" : "rgba(224,122,71,0.36)"
                );
                line.setAttribute("stroke-width", isHighlighted ? "1.4" : "1");
                line.setAttribute("opacity", String(pinAlpha));

                dot.setAttribute("cx", p.x.toFixed(1));
                dot.setAttribute("cy", p.y.toFixed(1));
                dot.setAttribute("r", isHighlighted ? "4" : "2.75");
                dot.setAttribute("opacity", String(pinAlpha));
            }
        },
    });

    if (!calibre) {
        if (webglFallback) webglFallback.hidden = false;
        calibreCanvas.hidden = true;
    } else {
        const scrollDeckToLayer = (layerId, instant = false) => {
            if (!layerCardsWrap || !isMobileLayout()) return;
            const targetCard = layerCards.find((c) => Number(c.dataset.layer) === layerId);
            if (!targetCard) return;
            const left = targetCard.offsetLeft - layerCardsWrap.offsetLeft;
            layerCardsWrap.scrollTo({
                left: Math.max(0, left),
                behavior: instant || prefersReducedMotion ? "auto" : "smooth",
            });
        };

        // Support deep-link preview params (?explode=1&layer=4)
        const urlParams = new URLSearchParams(window.location.search);
        const initExplodeParam = urlParams.get("explode");
        const initLayerParam = urlParams.get("layer");
        if (initExplodeParam !== null) {
            const val = Math.max(0, Math.min(1, parseFloat(initExplodeParam) || 0));
            manualOverride = true;
            calibre.setExplode(val, true);
            syncControlsUI(val);
        }
        if (initLayerParam !== null) {
            const lid = parseInt(initLayerParam, 10);
            if (lid >= 1 && lid <= 6) {
                calibre.setActiveLayer(lid);
                setActiveLayerUI(lid);
                requestAnimationFrame(() => scrollDeckToLayer(lid, true));
            }
        }

        const focusLayer = (layerId, scrollToCard = false, toggleable = true) => {
            const next = toggleable && activeLayerId === layerId && !scrollToCard ? 0 : layerId;
            setActiveLayerUI(next);
            calibre.setActiveLayer(next);
            if (next > 0 && calibre.getState().targetExplode < 0.85) {
                manualOverride = true;
                calibre.setExplode(1);
            }
            if (scrollToCard && next > 0) {
                if (isMobileLayout()) {
                    scrollDeckToLayer(next);
                } else {
                    const targetCard = layerCards.find((c) => Number(c.dataset.layer) === next);
                    targetCard?.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "center" });
                }
            }
        };

        // Layer card clicks
        for (const card of layerCards) {
            card.addEventListener("click", () => {
                manualOverride = true;
                const lid = Number(card.dataset.layer);
                if (isMobileLayout()) {
                    focusLayer(lid, true, false);
                } else {
                    focusLayer(lid, false, true);
                }
            });
        }

        // Mobile L-06..L-01 quick-jump tabs
        for (const tab of layerTabs) {
            tab.addEventListener("click", () => {
                manualOverride = true;
                focusLayer(Number(tab.dataset.layerTab), true, false);
            });
        }

        // Sync horizontal mobile swipe deck with the 3D watch right above it
        if (layerCardsWrap) {
            let deckScrollTimer = null;
            layerCardsWrap.addEventListener(
                "scroll",
                () => {
                    if (!isMobileLayout()) return;
                    if (deckScrollTimer) clearTimeout(deckScrollTimer);
                    deckScrollTimer = setTimeout(() => {
                        const wrapLeft = layerCardsWrap.scrollLeft;
                        const wrapMid = wrapLeft + layerCardsWrap.clientWidth * 0.35;
                        let bestId = 0;
                        let bestDist = Infinity;
                        for (const card of layerCards) {
                            const cardMid = (card.offsetLeft - layerCardsWrap.offsetLeft) + card.offsetWidth * 0.5;
                            const dist = Math.abs(cardMid - wrapMid);
                            if (dist < bestDist) {
                                bestDist = dist;
                                bestId = Number(card.dataset.layer);
                            }
                        }
                        if (bestId && bestId !== activeLayerId) {
                            manualOverride = true;
                            setActiveLayerUI(bestId);
                            calibre.setActiveLayer(bestId);
                            if (calibre.getState().targetExplode < 0.85) {
                                calibre.setExplode(1);
                            }
                        }
                    }, 90);
                },
                { passive: true }
            );
        }

        // Projected pin clicks
        for (const [id, pin] of pinMap.entries()) {
            pin.addEventListener("click", () => {
                manualOverride = true;
                focusLayer(id, true, false);
            });
        }

        // Scrubber slider
        if (explodeSlider) {
            explodeSlider.addEventListener("input", () => {
                manualOverride = true;
                const val = Number(explodeSlider.value) / 100;
                calibre.setExplode(val);
                if (val < 0.25 && activeLayerId !== 0) {
                    setActiveLayerUI(0);
                    calibre.setActiveLayer(0);
                }
            });
        }

        // Quick Explode / Assemble toggle
        if (toggleExplodeBtn) {
            toggleExplodeBtn.addEventListener("click", () => {
                manualOverride = true;
                const current = calibre.getState().targetExplode;
                const next = current >= 0.5 ? 0 : 1;
                calibre.setExplode(next);
                if (next === 0) {
                    setActiveLayerUI(0);
                    calibre.setActiveLayer(0);
                } else if (isMobileLayout() && activeLayerId === 0) {
                    setActiveLayerUI(6);
                    calibre.setActiveLayer(6);
                }
            });
        }

        // Hero "Explode view" CTA
        if (explodeCta) {
            explodeCta.addEventListener("click", () => {
                if (isMobileLayout()) {
                    manualOverride = true;
                    calibre.setExplode(1);
                    setActiveLayerUI(6);
                    calibre.setActiveLayer(6);
                    scrollDeckToLayer(6);
                    const target = stageSection || anatomyTrack;
                    target?.scrollIntoView({
                        behavior: prefersReducedMotion ? "auto" : "smooth",
                        block: "start",
                    });
                    return;
                }
                manualOverride = false;
                calibre.setExplode(1);
                if (anatomyTrack) {
                    anatomyTrack.scrollIntoView({
                        behavior: prefersReducedMotion ? "auto" : "smooth",
                        block: "start",
                    });
                }
            });
        }

        // Speed buttons (1x Real-time vs 0.2x Slow-Mo)
        for (const btn of speedBtns) {
            btn.addEventListener("click", () => {
                const spd = parseFloat(btn.dataset.speed || "1");
                calibre.setSpeed(spd);
                calibre.setPlaying(true);
                if (playPauseLabel) playPauseLabel.textContent = "Pause";
                for (const b of speedBtns) b.classList.toggle("is-active", b === btn);
            });
        }

        // Camera preset buttons
        for (const btn of presetBtns) {
            btn.addEventListener("click", () => {
                calibre.setPreset(btn.dataset.preset || "auto");
                for (const b of presetBtns) b.classList.toggle("is-active", b === btn);
            });
        }

        // Play / Pause control (WCAG 2.2.2)
        if (playPauseBtn) {
            if (prefersReducedMotion && playPauseLabel) {
                playPauseLabel.textContent = "Play";
                playPauseBtn.setAttribute("aria-label", "Play movement");
            }
            playPauseBtn.addEventListener("click", () => {
                const nextPlaying = !calibre.getState().playing;
                calibre.setPlaying(nextPlaying);
                if (playPauseLabel) playPauseLabel.textContent = nextPlaying ? "Pause" : "Play";
                playPauseBtn.setAttribute(
                    "aria-label",
                    nextPlaying ? "Pause movement" : "Play movement"
                );
            });
        }

        // On mobile, "Layers" nav link scrolls straight to the paired 3D watch + layer deck
        const layersNavLink = document.querySelector('.site-nav a[data-nav="anatomy"]');
        if (layersNavLink && stageSection) {
            layersNavLink.addEventListener("click", (e) => {
                if (!isMobileLayout()) return;
                e.preventDefault();
                manualOverride = true;
                if (calibre.getState().targetExplode < 0.85) {
                    calibre.setExplode(1);
                }
                if (activeLayerId === 0) {
                    setActiveLayerUI(6);
                    calibre.setActiveLayer(6);
                }
                stageSection.scrollIntoView({
                    behavior: prefersReducedMotion ? "auto" : "smooth",
                    block: "start",
                });
            });
        }

        // Scroll-driven choreography on desktop (smoothly explodes as #anatomy enters)
        const updateFromScroll = () => {
            if (window.innerWidth <= 1080) return;
            if (!anatomyTrack) return;

            const rect = anatomyTrack.getBoundingClientRect();
            const vh = window.innerHeight;

            // If user scrolled all the way back to top, release manual override so hero re-assembles smoothly
            if (window.scrollY < 40 && initExplodeParam === null) {
                manualOverride = false;
            }
            if (manualOverride) return;

            // Progress 0 at top of page -> 1 once anatomy header reaches upper third
            const startY = vh * 0.92;
            const endY = vh * 0.22;
            const raw = (startY - rect.top) / (startY - endY);
            const explodeProgress = Math.max(0, Math.min(1, raw));
            calibre.setExplode(explodeProgress);

            if (explodeProgress < 0.35) {
                if (activeLayerId !== 0) {
                    setActiveLayerUI(0);
                    calibre.setActiveLayer(0);
                }
                return;
            }

            // Highlight whichever layer card sits closest to viewport center
            const mid = vh * 0.48;
            let bestId = 0;
            let bestDist = Infinity;
            for (const card of layerCards) {
                const cr = card.getBoundingClientRect();
                if (cr.bottom < vh * 0.1 || cr.top > vh * 0.9) continue;
                const center = (cr.top + cr.bottom) * 0.5;
                const dist = Math.abs(center - mid);
                if (dist < bestDist) {
                    bestDist = dist;
                    bestId = Number(card.dataset.layer);
                }
            }
            if (bestId !== activeLayerId) {
                setActiveLayerUI(bestId);
                calibre.setActiveLayer(bestId);
            }
        };

        window.addEventListener("scroll", updateFromScroll, { passive: true });
        window.addEventListener("resize", updateFromScroll, { passive: true });
        if (initExplodeParam === null) {
            updateFromScroll();
        }
    }
}

/* ==================== POINTER SPOTLIGHT ==================== */

if (!prefersReducedMotion) {
    const spotlights = document.querySelectorAll("[data-spotlight]");
    for (const el of spotlights) {
        el.addEventListener("pointermove", (e) => {
            const r = el.getBoundingClientRect();
            el.style.setProperty("--mx", `${e.clientX - r.left}px`);
            el.style.setProperty("--my", `${e.clientY - r.top}px`);
        });
    }
}

/* ==================== ACTIVE NAV HIGHLIGHT ==================== */

const navLinks = Array.from(document.querySelectorAll(".site-nav a[data-nav]"));
if (navLinks.length && "IntersectionObserver" in window) {
    const sections = navLinks
        .map((link) => document.getElementById(link.dataset.nav))
        .filter(Boolean);

    const setCurrent = (activeId) => {
        for (const link of navLinks) {
            if (link.dataset.nav === activeId) {
                link.setAttribute("aria-current", "true");
            } else {
                link.removeAttribute("aria-current");
            }
        }
    };

    const navObserver = new IntersectionObserver(
        (entries) => {
            if (window.scrollY < 160) {
                setCurrent(null);
                return;
            }
            for (const entry of entries) {
                if (entry.isIntersecting) setCurrent(entry.target.id);
            }
        },
        { rootMargin: "-35% 0px -55% 0px" }
    );
    sections.forEach((s) => navObserver.observe(s));
    window.addEventListener(
        "scroll",
        () => {
            if (window.scrollY < 160) setCurrent(null);
        },
        { passive: true }
    );
}

/* ==================== RECAPTCHA HELPER ==================== */

const siteKeyEl = document.querySelector('meta[name="recaptcha-site-key"]');
const siteKey = siteKeyEl ? siteKeyEl.getAttribute("content") : null;

function recaptchaToken(action) {
    if (!siteKey || typeof window.grecaptcha === "undefined") {
        return Promise.resolve(null);
    }
    return window.grecaptcha.ready
        ? new Promise((resolve) => {
              window.grecaptcha.ready(() => {
                  window.grecaptcha
                      .execute(siteKey, { action })
                      .then(resolve, () => resolve(null));
              });
          })
        : Promise.resolve(null);
}

/* ==================== RÉSUMÉ DOWNLOAD ==================== */

const resumeForm = document.getElementById("resumeForm");
const resumeToken = document.getElementById("resumeToken");
const resumeErrorEl = document.getElementById("resumeError");

if (resumeErrorEl && window.location.search) {
    const params = new URLSearchParams(window.location.search);
    const rErr = params.get("resume_error");
    if (rErr === "bot_check") {
        resumeErrorEl.textContent = "The bot check did not pass — please try the download again.";
        resumeErrorEl.hidden = false;
    } else if (rErr === "rate_limit") {
        resumeErrorEl.textContent = "Too many download requests — please try again in a minute.";
        resumeErrorEl.hidden = false;
    }
}

if (resumeForm && resumeToken) {
    const triggers = document.querySelectorAll("[data-resume-trigger]");
    for (const btn of triggers) {
        btn.addEventListener("click", () => {
            btn.disabled = true;
            recaptchaToken("downloadresume").then((token) => {
                if (token) resumeToken.value = token;
                resumeForm.submit();
                setTimeout(() => {
                    btn.disabled = false;
                }, 900);
            });
        });
    }
}

/* ==================== CONTACT FORM + :USER-INVALID ARIA SYNC ==================== */

const form = document.getElementById("contactForm");
if (form) {
    const supportsUserInvalid =
        window.CSS && CSS.supports && CSS.supports("selector(:user-invalid)");
    const dirtyState = new WeakMap();
    const flagged = new WeakSet();

    const linkError = (el, shown) => {
        const errorId = el.getAttribute("data-error");
        if (!errorId) return;
        const ids = (el.getAttribute("aria-describedby") || "")
            .split(/\s+/)
            .filter((id) => id && id !== errorId);
        if (shown) ids.push(errorId);
        if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
        else el.removeAttribute("aria-describedby");
    };

    const syncField = (el, forceFallbackCheck) => {
        if (!el?.matches?.("input, select, textarea")) return;
        if (el.type === "hidden" || el.name === "website") return;

        let invalid = false;
        if (supportsUserInvalid) {
            invalid = el.matches(":user-invalid");
        } else if (forceFallbackCheck) {
            invalid = !el.validity.valid;
            el.classList.toggle("user-invalid-fallback", invalid);
            el.classList.toggle("user-valid-fallback", !invalid);
        } else {
            invalid = el.classList.contains("user-invalid-fallback");
        }

        if (invalid) {
            el.setAttribute("aria-invalid", "true");
            linkError(el, true);
            flagged.add(el);
        } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
            el.setAttribute("aria-invalid", "false");
            linkError(el, false);
            flagged.delete(el);
        }
    };

    for (const el of form.querySelectorAll("input, select, textarea")) {
        if (el.type !== "hidden" && el.name !== "website") {
            el.setAttribute("aria-invalid", "false");
        }
    }

    form.addEventListener(
        "blur",
        (e) => {
            const el = e.target;
            if (!el?.matches?.("input, select, textarea")) return;
            if (!supportsUserInvalid) {
                const st = dirtyState.get(el) || { interacted: false, blurred: false };
                st.blurred = true;
                dirtyState.set(el, st);
                if (st.interacted) syncField(el, true);
            } else {
                syncField(el, false);
            }
        },
        true
    );

    form.addEventListener("input", (e) => {
        const el = e.target;
        if (!el?.matches?.("input, select, textarea")) return;
        if (!supportsUserInvalid) {
            const st = dirtyState.get(el) || { interacted: false, blurred: false };
            st.interacted = true;
            dirtyState.set(el, st);
            if (st.blurred) syncField(el, true);
        } else if (el.hasAttribute("aria-invalid")) {
            syncField(el, false);
        }
    });

    form.addEventListener(
        "invalid",
        (e) => {
            const el = e.target;
            if (!supportsUserInvalid) {
                dirtyState.set(el, { interacted: true, blurred: true });
                syncField(el, true);
            } else {
                syncField(el, false);
            }
        },
        true
    );

    form.addEventListener("reset", () => {
        setTimeout(() => {
            for (const el of form.querySelectorAll("input, select, textarea")) {
                dirtyState.delete(el);
                el.classList.remove("user-invalid-fallback", "user-valid-fallback");
                if (el.type !== "hidden" && el.name !== "website") {
                    el.setAttribute("aria-invalid", "false");
                    linkError(el, false);
                    flagged.delete(el);
                }
            }
        }, 0);
    });

    const submit = document.getElementById("contactSubmit");
    const submitLabel = submit?.querySelector("span");
    const status = document.getElementById("contactStatus");
    const tokenField = document.getElementById("contactToken");

    const setSubmitText = (text) => {
        if (submitLabel) submitLabel.textContent = text;
        else if (submit) submit.textContent = text;
    };

    form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!form.checkValidity()) {
            const firstInvalid = form.querySelector(":invalid");
            if (firstInvalid) {
                if (!supportsUserInvalid) {
                    for (const el of form.querySelectorAll(":invalid")) {
                        dirtyState.set(el, { interacted: true, blurred: true });
                        syncField(el, true);
                    }
                }
                firstInvalid.focus();
            }
            form.reportValidity();
            return;
        }

        submit.disabled = true;
        setSubmitText("Sending…");
        status.textContent = "";
        status.className = "form-status";

        recaptchaToken("contact")
            .then((token) => {
                if (token) tokenField.value = token;
                return fetch(form.action, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Accept: "application/json",
                    },
                    body: JSON.stringify({
                        name: form.elements.name.value,
                        email: form.elements.email.value,
                        company: form.elements.company.value,
                        message: form.elements.message.value,
                        website: form.elements.website.value,
                        token: tokenField.value,
                    }),
                });
            })
            .then((resp) =>
                resp
                    .json()
                    .catch(() => ({}))
                    .then((json) => {
                        if (resp.ok && json.status === "ok") {
                            status.textContent = "Thanks — your message is on its way.";
                            status.classList.add("ok");
                            form.reset();
                        } else if (resp.status === 422 && json.errors) {
                            const first = Object.values(json.errors)[0];
                            status.textContent = Array.isArray(first) ? first[0] : first;
                            status.classList.add("err");
                        } else {
                            status.textContent =
                                (json && json.message) ||
                                "Something went wrong. Please try again in a moment.";
                            status.classList.add("err");
                        }
                    })
            )
            .catch(() => {
                status.textContent = "Couldn't reach the server. Please try again in a moment.";
                status.classList.add("err");
            })
            .finally(() => {
                submit.disabled = false;
                setSubmitText("Send message");
            });
    });
}
