/* wheelmaker.dev — vanilla JS. No framework. */
(function () {
    "use strict";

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

    function csrfToken() {
        var el = document.querySelector('meta[name="csrf-token"]');
        return el ? el.getAttribute("content") : "";
    }

    /* ---- active nav highlight ---- */
    var navLinks = Array.prototype.slice.call(
        document.querySelectorAll(".site-nav a[data-nav]")
    );
    if (navLinks.length && "IntersectionObserver" in window) {
        var linkById = {};
        var sections = [];
        navLinks.forEach(function (link) {
            var id = link.getAttribute("data-nav");
            var section = document.getElementById(id);
            if (section) {
                linkById[id] = link;
                sections.push(section);
            }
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
        sections.forEach(function (section) {
            navObserver.observe(section);
        });
        window.addEventListener(
            "scroll",
            function () {
                if (window.scrollY < 160) {
                    setCurrent(null);
                }
            },
            { passive: true }
        );
    }

    /* ---- accessible form validation (:user-invalid + ARIA sync) ---- */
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
            if (!el || !el.matches || !el.matches("input, select, textarea")) {
                return;
            }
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

        /* ---- contact form submit ---- */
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
                    var data = new FormData(form);
                    return fetch(form.action, {
                        method: "POST",
                        headers: {
                            "X-CSRF-TOKEN": csrfToken(),
                            "X-Requested-With": "XMLHttpRequest",
                            Accept: "application/json",
                        },
                        body: data,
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
                                status.textContent =
                                    "Thanks — your message is on its way.";
                                status.classList.add("ok");
                                form.reset();
                            } else if (resp.status === 422 && json.errors) {
                                var first = Object.values(json.errors)[0];
                                status.textContent = Array.isArray(first)
                                    ? first[0]
                                    : first;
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

    /* ---- résumé download ---- */
    var resumeBtn = document.getElementById("resumeBtn");
    var resumeForm = document.getElementById("resumeForm");
    if (resumeBtn && resumeForm) {
        var resumeToken = document.getElementById("resumeToken");
        resumeBtn.addEventListener("click", function () {
            resumeBtn.disabled = true;
            recaptchaToken("downloadresume").then(function (token) {
                if (token) resumeToken.value = token;
                resumeForm.submit();
                resumeBtn.disabled = false;
            });
        });
    }
})();
