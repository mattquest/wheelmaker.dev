/* wheelmaker.dev — vanilla JS. Precision horological canvas + spotlight + forms. */
(function () {
    "use strict";

    var yearEl = document.getElementById("year");
    if (yearEl) {
        yearEl.textContent = String(new Date().getFullYear());
    }

    var prefersReducedMotion =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ---- Interactive Wheelmaker Precision Escapement Canvas ---- */
    var canvas = document.getElementById("wheelCanvas");
    var degEl = document.getElementById("wheelDeg");

    if (canvas && canvas.getContext) {
        var ctx = canvas.getContext("2d");
        var angle = 0.74; // calibrated resting angle (~42.4 deg)
        var targetTiltX = 0;
        var targetTiltY = 0;
        var tiltX = 0;
        var tiltY = 0;
        var hoverBoost = 0;
        var targetBoost = 0;
        var rafId = null;

        var resizeCanvas = function () {
            var rect = canvas.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            var dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(rect.width * dpr);
            canvas.height = Math.round(rect.height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };

        var drawWheel = function (t) {
            var rect = canvas.getBoundingClientRect();
            var w = rect.width;
            var h = rect.height;
            if (!w || !h) return;

            ctx.clearRect(0, 0, w, h);

            var cx = w * 0.5 + tiltX * 10;
            var cy = h * 0.5 + tiltY * 10;
            var R = Math.min(w, h) * 0.37;

            // Subtle ambient glow behind the mechanism
            var glow = ctx.createRadialGradient(cx, cy, R * 0.08, cx, cy, R * 1.18);
            glow.addColorStop(0, "rgba(224, 122, 71, 0.13)");
            glow.addColorStop(0.55, "rgba(224, 122, 71, 0.025)");
            glow.addColorStop(1, "rgba(224, 122, 71, 0)");
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(cx, cy, R * 1.18, 0, Math.PI * 2);
            ctx.fill();

            // Static drafting crosshairs
            ctx.strokeStyle = "rgba(244, 240, 232, 0.06)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(cx - R * 1.16, cy);
            ctx.lineTo(cx + R * 1.16, cy);
            ctx.moveTo(cx, cy - R * 1.16);
            ctx.lineTo(cx, cy + R * 1.16);
            ctx.stroke();

            // Outer calibrated bezel (static ticks)
            ctx.save();
            ctx.translate(cx, cy);
            ctx.strokeStyle = "rgba(244, 240, 232, 0.14)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(0, 0, R, 0, Math.PI * 2);
            ctx.stroke();

            for (var i = 0; i < 72; i++) {
                var a = (i / 72) * Math.PI * 2;
                var isCardinal = i % 18 === 0;
                var isMajor = i % 6 === 0;
                var len = isCardinal ? 11 : isMajor ? 7 : 3.5;
                ctx.strokeStyle = isCardinal
                    ? "rgba(240, 148, 100, 0.85)"
                    : isMajor
                      ? "rgba(244, 240, 232, 0.34)"
                      : "rgba(244, 240, 232, 0.12)";
                ctx.lineWidth = isCardinal ? 1.4 : 1;
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * (R - len), Math.sin(a) * (R - len));
                ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R);
                ctx.stroke();
            }

            // Rotating copper calibration arc on outer bezel
            ctx.strokeStyle = "rgba(224, 122, 71, 0.82)";
            ctx.lineWidth = 1.75;
            ctx.beginPath();
            ctx.arc(0, 0, R + 7, t * 0.45, t * 0.45 + Math.PI * 0.42);
            ctx.stroke();

            ctx.strokeStyle = "rgba(244, 240, 232, 0.20)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(0, 0, R + 7, t * 0.45 + Math.PI, t * 0.45 + Math.PI * 1.28);
            ctx.stroke();

            // Primary precision wheel (8 spokes + rim)
            ctx.save();
            ctx.rotate(t);
            var rMid = R * 0.72;
            ctx.strokeStyle = "rgba(244, 240, 232, 0.24)";
            ctx.lineWidth = 1.15;
            ctx.beginPath();
            ctx.arc(0, 0, rMid, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = "rgba(244, 240, 232, 0.09)";
            ctx.setLineDash([2, 4]);
            ctx.beginPath();
            ctx.arc(0, 0, R * 0.85, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);

            for (var s = 0; s < 8; s++) {
                var sa = (s / 8) * Math.PI * 2;
                ctx.strokeStyle = s % 2 === 0
                    ? "rgba(244, 240, 232, 0.26)"
                    : "rgba(244, 240, 232, 0.11)";
                ctx.lineWidth = s % 2 === 0 ? 1.2 : 0.9;
                ctx.beginPath();
                ctx.moveTo(Math.cos(sa) * (R * 0.18), Math.sin(sa) * (R * 0.18));
                ctx.lineTo(Math.cos(sa) * rMid, Math.sin(sa) * rMid);
                ctx.stroke();

                // Rim pivot jewel on cardinal spokes
                if (s % 2 === 0) {
                    var px = Math.cos(sa) * rMid;
                    var py = Math.sin(sa) * rMid;
                    ctx.fillStyle = s === 0 ? "#f09464" : "#f4f0e8";
                    ctx.beginPath();
                    ctx.arc(px, py, s === 0 ? 3.2 : 2.1, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            ctx.restore();

            // Counter-rotating inner balance ring
            ctx.save();
            ctx.rotate(-t * 1.45);
            var rInner = R * 0.44;
            ctx.strokeStyle = "rgba(224, 122, 71, 0.42)";
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.arc(0, 0, rInner, 0, Math.PI * 2);
            ctx.stroke();

            for (var k = 0; k < 24; k++) {
                var ka = (k / 24) * Math.PI * 2;
                ctx.strokeStyle = k % 6 === 0
                    ? "rgba(240, 148, 100, 0.65)"
                    : "rgba(244, 240, 232, 0.14)";
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(Math.cos(ka) * (rInner - 4), Math.sin(ka) * (rInner - 4));
                ctx.lineTo(Math.cos(ka) * (rInner + 3), Math.sin(ka) * (rInner + 3));
                ctx.stroke();
            }

            // Inner orbital node
            var ox = Math.cos(0.4) * rInner;
            var oy = Math.sin(0.4) * rInner;
            ctx.fillStyle = "#08080a";
            ctx.strokeStyle = "#f09464";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(ox, oy, 4.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();

            // Center escapement hub
            ctx.fillStyle = "#0e0e11";
            ctx.strokeStyle = "rgba(244, 240, 232, 0.42)";
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.arc(0, 0, R * 0.16, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#e07a47";
            ctx.beginPath();
            ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();

            if (degEl) {
                var deg = ((t * 180) / Math.PI) % 360;
                if (deg < 0) deg += 360;
                degEl.textContent = deg.toFixed(1).padStart(5, "0") + "°";
            }
        };

        var frame = canvas.parentElement;
        if (frame && !prefersReducedMotion) {
            frame.addEventListener("pointermove", function (e) {
                var r = frame.getBoundingClientRect();
                targetTiltX = ((e.clientX - r.left) / r.width - 0.5) * 2;
                targetTiltY = ((e.clientY - r.top) / r.height - 0.5) * 2;
                targetBoost = 1;
            });
            frame.addEventListener("pointerleave", function () {
                targetTiltX = 0;
                targetTiltY = 0;
                targetBoost = 0;
            });
        }

        resizeCanvas();
        window.addEventListener("resize", function () {
            resizeCanvas();
            drawWheel(angle);
        });

        if (prefersReducedMotion) {
            drawWheel(angle);
        } else {
            var last = performance.now();
            var tick = function (now) {
                var dt = Math.min((now - last) / 1000, 0.05);
                last = now;
                tiltX += (targetTiltX - tiltX) * 0.08;
                tiltY += (targetTiltY - tiltY) * 0.08;
                hoverBoost += (targetBoost - hoverBoost) * 0.06;
                angle += dt * (0.14 + hoverBoost * 0.24);
                drawWheel(angle);
                rafId = requestAnimationFrame(tick);
            };
            drawWheel(angle);
            rafId = requestAnimationFrame(tick);

            document.addEventListener("visibilitychange", function () {
                if (document.hidden && rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = null;
                } else if (!document.hidden && !rafId) {
                    last = performance.now();
                    rafId = requestAnimationFrame(tick);
                }
            });
        }
    }

    /* ---- Pointer spotlight on cards & ledger rows ---- */
    if (!prefersReducedMotion) {
        var spotlights = document.querySelectorAll("[data-spotlight]");
        Array.prototype.forEach.call(spotlights, function (el) {
            el.addEventListener("pointermove", function (e) {
                var r = el.getBoundingClientRect();
                el.style.setProperty("--mx", e.clientX - r.left + "px");
                el.style.setProperty("--my", e.clientY - r.top + "px");
            });
        });
    }

    /* ---- Active section highlight in top nav ---- */
    var navLinks = Array.prototype.slice.call(
        document.querySelectorAll(".site-nav a[data-nav]")
    );
    if (navLinks.length && "IntersectionObserver" in window) {
        var sections = [];
        navLinks.forEach(function (link) {
            var section = document.getElementById(link.getAttribute("data-nav"));
            if (section) sections.push(section);
        });

        var setCurrent = function (activeId) {
            navLinks.forEach(function (link) {
                if (link.getAttribute("data-nav") === activeId) {
                    link.setAttribute("aria-current", "true");
                } else {
                    link.removeAttribute("aria-current");
                }
            });
        };

        var navObserver = new IntersectionObserver(
            function (entries) {
                if (window.scrollY < 160) {
                    setCurrent(null);
                    return;
                }
                entries.forEach(function (entry) {
                    if (entry.isIntersecting) {
                        setCurrent(entry.target.id);
                    }
                });
            },
            { rootMargin: "-35% 0px -55% 0px" }
        );
        sections.forEach(function (s) {
            navObserver.observe(s);
        });
        window.addEventListener(
            "scroll",
            function () {
                if (window.scrollY < 160) setCurrent(null);
            },
            { passive: true }
        );
    }

    /* ---- reCAPTCHA helper ---- */
    var siteKeyEl = document.querySelector('meta[name="recaptcha-site-key"]');
    var siteKey = siteKeyEl ? siteKeyEl.getAttribute("content") : null;

    function recaptchaToken(action) {
        if (!siteKey || typeof grecaptcha === "undefined") {
            return Promise.resolve(null);
        }
        return grecaptcha.ready
            ? new Promise(function (resolve) {
                  grecaptcha.ready(function () {
                      grecaptcha
                          .execute(siteKey, { action: action })
                          .then(resolve, function () {
                              resolve(null);
                          });
                  });
              })
            : Promise.resolve(null);
    }

    /* ---- Résumé download (all triggers) ---- */
    var resumeForm = document.getElementById("resumeForm");
    var resumeToken = document.getElementById("resumeToken");
    var resumeErrorEl = document.getElementById("resumeError");

    if (resumeErrorEl && window.location.search) {
        var params = new URLSearchParams(window.location.search);
        var rErr = params.get("resume_error");
        if (rErr === "bot_check") {
            resumeErrorEl.textContent = "The bot check did not pass — please try the download again.";
            resumeErrorEl.hidden = false;
        } else if (rErr === "rate_limit") {
            resumeErrorEl.textContent = "Too many download requests — please try again in a minute.";
            resumeErrorEl.hidden = false;
        }
    }

    if (resumeForm && resumeToken) {
        var triggers = document.querySelectorAll("[data-resume-trigger]");
        Array.prototype.forEach.call(triggers, function (btn) {
            btn.addEventListener("click", function () {
                btn.disabled = true;
                recaptchaToken("downloadresume").then(function (token) {
                    if (token) resumeToken.value = token;
                    resumeForm.submit();
                    setTimeout(function () {
                        btn.disabled = false;
                    }, 900);
                });
            });
        });
    }

    /* ---- Contact form + accessible :user-invalid validation ---- */
    var form = document.getElementById("contactForm");
    if (form) {
        var supportsUserInvalid =
            window.CSS && CSS.supports && CSS.supports("selector(:user-invalid)");
        var dirtyState = new WeakMap();
        var flagged = new WeakSet();

        var linkError = function (el, shown) {
            var errorId = el.getAttribute("data-error");
            if (!errorId) return;
            var ids = (el.getAttribute("aria-describedby") || "")
                .split(/\s+/)
                .filter(function (id) {
                    return id && id !== errorId;
                });
            if (shown) ids.push(errorId);
            if (ids.length) {
                el.setAttribute("aria-describedby", ids.join(" "));
            } else {
                el.removeAttribute("aria-describedby");
            }
        };

        var syncField = function (el, forceFallbackCheck) {
            if (!el || !el.matches || !el.matches("input, select, textarea")) return;
            if (el.type === "hidden" || el.name === "website") return;

            var invalid = false;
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

        Array.prototype.forEach.call(
            form.querySelectorAll("input, select, textarea"),
            function (el) {
                if (el.type !== "hidden" && el.name !== "website") {
                    el.setAttribute("aria-invalid", "false");
                }
            }
        );

        form.addEventListener(
            "blur",
            function (e) {
                var el = e.target;
                if (!el.matches || !el.matches("input, select, textarea")) return;
                if (!supportsUserInvalid) {
                    var st = dirtyState.get(el) || { interacted: false, blurred: false };
                    st.blurred = true;
                    dirtyState.set(el, st);
                    if (st.interacted) syncField(el, true);
                } else {
                    syncField(el, false);
                }
            },
            true
        );

        form.addEventListener("input", function (e) {
            var el = e.target;
            if (!el.matches || !el.matches("input, select, textarea")) return;
            if (!supportsUserInvalid) {
                var st = dirtyState.get(el) || { interacted: false, blurred: false };
                st.interacted = true;
                dirtyState.set(el, st);
                if (st.blurred) syncField(el, true);
            } else if (el.hasAttribute("aria-invalid")) {
                syncField(el, false);
            }
        });

        form.addEventListener(
            "invalid",
            function (e) {
                var el = e.target;
                if (!supportsUserInvalid) {
                    dirtyState.set(el, { interacted: true, blurred: true });
                    syncField(el, true);
                } else {
                    syncField(el, false);
                }
            },
            true
        );

        form.addEventListener("reset", function () {
            setTimeout(function () {
                Array.prototype.forEach.call(
                    form.querySelectorAll("input, select, textarea"),
                    function (el) {
                        dirtyState.delete(el);
                        el.classList.remove("user-invalid-fallback", "user-valid-fallback");
                        if (el.type !== "hidden" && el.name !== "website") {
                            el.setAttribute("aria-invalid", "false");
                            linkError(el, false);
                            flagged.delete(el);
                        }
                    }
                );
            }, 0);
        });

        var submit = document.getElementById("contactSubmit");
        var submitLabel = submit ? submit.querySelector("span") : null;
        var status = document.getElementById("contactStatus");
        var tokenField = document.getElementById("contactToken");

        var setSubmitText = function (text) {
            if (submitLabel) {
                submitLabel.textContent = text;
            } else if (submit) {
                submit.textContent = text;
            }
        };

        form.addEventListener("submit", function (e) {
            e.preventDefault();
            if (!form.checkValidity()) {
                var firstInvalid = form.querySelector(":invalid");
                if (firstInvalid) {
                    if (!supportsUserInvalid) {
                        Array.prototype.forEach.call(
                            form.querySelectorAll(":invalid"),
                            function (el) {
                                dirtyState.set(el, { interacted: true, blurred: true });
                                syncField(el, true);
                            }
                        );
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
                .then(function (token) {
                    if (token) tokenField.value = token;
                    var payload = {
                        name: form.elements.name.value,
                        email: form.elements.email.value,
                        company: form.elements.company.value,
                        message: form.elements.message.value,
                        website: form.elements.website.value,
                        token: tokenField.value,
                    };
                    return fetch(form.action, {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            Accept: "application/json",
                        },
                        body: JSON.stringify(payload),
                    });
                })
                .then(function (resp) {
                    return resp
                        .json()
                        .catch(function () {
                            return {};
                        })
                        .then(function (json) {
                            if (resp.ok && json.status === "ok") {
                                status.textContent = "Thanks — your message is on its way.";
                                status.classList.add("ok");
                                form.reset();
                            } else if (resp.status === 422 && json.errors) {
                                var first = Object.values(json.errors)[0];
                                status.textContent = Array.isArray(first) ? first[0] : first;
                                status.classList.add("err");
                            } else {
                                status.textContent =
                                    (json && json.message) ||
                                    "Something went wrong. Please try again in a moment.";
                                status.classList.add("err");
                            }
                        });
                })
                .catch(function () {
                    status.textContent =
                        "Couldn't reach the server. Please try again in a moment.";
                    status.classList.add("err");
                })
                .finally(function () {
                    submit.disabled = false;
                    setSubmitText("Send message");
                });
        });
    }
})();
