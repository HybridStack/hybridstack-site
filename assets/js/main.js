/* Hybrid Stack — site interactions */
(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.add("has-js");

  function storageGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function storageSet(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* storage may be unavailable */ }
  }

  /* ---------- Theme ---------- */
  var THEME_KEY = "hs-theme";
  var themeToggle = document.querySelector(".theme-toggle");
  var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  var theme = storageGet(THEME_KEY) || (prefersDark ? "dark" : "light");
  var themeColor = document.querySelector('meta[name="theme-color"]');
  function applyTheme(value) {
    root.setAttribute("data-theme", value);
    if (themeColor) themeColor.setAttribute("content", value === "dark" ? "#0b1020" : "#f6f7fb");
  }
  applyTheme(theme);

  function syncToggle() {
    if (!themeToggle) return;
    themeToggle.setAttribute("aria-pressed", String(root.getAttribute("data-theme") === "dark"));
  }
  syncToggle();

  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      storageSet(THEME_KEY, next);
      syncToggle();
    });
  }

  /* ---------- Current year ---------- */
  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- Ambient motion graphics trigger ---------- */
  function supportsMotion() {
    return window.matchMedia && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  if (supportsMotion()) {
    root.classList.add("motion-ok");
  }

  /* ---------- Scroll progress + compact header ---------- */
  var progress = document.querySelector(".scroll-progress");
  var header = document.getElementById("site-header");
  var ticking = false;

  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      if (progress) progress.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + "%";
      if (header) header.classList.toggle("scrolled", window.scrollY > 40);
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  /* ---------- Active navigation ---------- */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll(".desktop-nav .nav-link"));
  var navMap = {};
  navLinks.forEach(function (link) {
    var id = link.getAttribute("href").replace("#", "");
    navMap[id] = link;
  });

  function setActive(id) {
    navLinks.forEach(function (link) {
      var active = navMap[id] === link;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  if ("IntersectionObserver" in window) {
    var navObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) setActive(entry.target.id);
      });
    }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
    Object.keys(navMap).forEach(function (id) {
      var section = document.getElementById(id);
      if (section) navObserver.observe(section);
    });
  }

  /* ---------- Reveal on scroll ---------- */
  var reveals = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
  if ("IntersectionObserver" in window) {
    var revealObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: .12 });
    reveals.forEach(function (el) { revealObserver.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* Safety net: never leave content hidden if the observer misses it */
  window.setTimeout(function () {
    reveals.forEach(function (el) { el.classList.add("is-visible"); });
  }, 2500);

  /* ---------- Mobile menu ---------- */
  var menuToggle = document.querySelector(".menu-toggle");
  var menuClose = document.querySelector(".menu-close");
  var menu = document.getElementById("mobile-menu");
  var overlay = document.getElementById("menu-overlay");

  function setMenu(open) {
    if (!menu || !overlay || !menuToggle) return;
    menu.classList.toggle("is-open", open);
    overlay.classList.toggle("is-open", open);
    menu.setAttribute("aria-hidden", String(!open));
    overlay.setAttribute("aria-hidden", String(!open));
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
    document.body.classList.toggle("menu-open", open);
    if (open) {
      var first = menu.querySelector("a");
      if (first) first.focus();
    }
  }

  if (menuToggle) menuToggle.addEventListener("click", function () {
    setMenu(menuToggle.getAttribute("aria-expanded") !== "true");
  });
  if (menuClose) menuClose.addEventListener("click", function () {
    setMenu(false);
    if (menuToggle) menuToggle.focus();
  });
  if (overlay) overlay.addEventListener("click", function () { setMenu(false); });
  if (menu) menu.querySelectorAll("a").forEach(function (link) {
    link.addEventListener("click", function () { setMenu(false); });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && menu && menu.classList.contains("is-open")) {
      setMenu(false);
      if (menuToggle) menuToggle.focus();
    }
  });
  window.addEventListener("resize", function () {
    if (window.innerWidth > 760 && menu && menu.classList.contains("is-open")) setMenu(false);
  });

  /* ---------- Service worker registration (PWA) ---------- */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/sw.js").then(function () {
        // offline support installed
      }).catch(function () {
        // silent fallback; site still works normally
      });
    });
    // If a new service worker takes over an already-loaded page (i.e. the
    // visitor had an older cached build), reload once so the fresh JS/CSS
    // actually apply instead of the stale cached copies.
    var hadController = !!navigator.serviceWorker.controller;
    var refreshed = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (!hadController || refreshed) { hadController = true; return; }
      refreshed = true;
      window.location.reload();
    });
  }

  /* ---------- Copy email + toast ---------- */
  var toast = document.getElementById("toast");
  var toastTimer;
  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toast.classList.remove("show"); }, 2400);
  }

  function legacyCopy(value) {
    return new Promise(function (resolve, reject) {
      var area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        var ok = document.execCommand("copy");
        document.body.removeChild(area);
        ok ? resolve() : reject(new Error("copy failed"));
      } catch (e) {
        document.body.removeChild(area);
        reject(e);
      }
    });
  }

  function copyText(value) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(value).catch(function () {
        return legacyCopy(value);
      });
    }
    return legacyCopy(value);
  }

  document.querySelectorAll("[data-copy]").forEach(function (button) {
    button.addEventListener("click", function () {
      copyText(button.getAttribute("data-copy")).then(function () {
        showToast("Email address copied");
      }).catch(function () {
        showToast("Could not copy — please select the address");
      });
    });
  });

  /* ---------- Contact form: POST to contact Worker, with mailto fallback ---------- */
  var contactForm = document.getElementById("contact-form");
  if (contactForm) {
    contactForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!contactForm.checkValidity()) {
        contactForm.reportValidity();
        return;
      }
      var tokenField = contactForm.querySelector('[name="cf-turnstile-response"]') ||
        contactForm.querySelector(".cf-turnstile-response");
      var token = tokenField ? tokenField.value : "";
      if (!token) {
        showToast("Please complete the verification checkbox first");
        return;
      }

      var submitButton = contactForm.querySelector('button[type="submit"]');
      var originalLabel = submitButton ? submitButton.innerHTML : "";
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "Sending…";
      }

      var data = new FormData(contactForm);
      var name = String(data.get("name") || "").trim();
      var email = String(data.get("email") || "").trim();
      var type = String(data.get("type") || "").trim();
      var budget = String(data.get("budget") || "Not specified").trim();
      var message = String(data.get("message") || "").trim();

      function resetWidget() {
        if (window.turnstile) {
          try { window.turnstile.reset(); } catch (e) { /* widget may not be ready */ }
        }
      }
      function restoreButton() {
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.innerHTML = originalLabel;
        }
      }
      function mailtoFallback(reason) {
        var subject = "Project enquiry — " + type;
        var body = [
          "Hi Hybrid Stack,", "", message, "", "---",
          "Name: " + name, "Email: " + email,
          "Project type: " + type, "Rough budget: " + budget,
          "", "(Direct email fallback: " + reason + ")"
        ].join("\n");
        window.location.href = "mailto:hello@hybridstack.dpdns.org?subject=" +
          encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
        showToast("Opening your email app instead — please press Send there");
      }

      fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name,
          email: email,
          type: type,
          budget: budget,
          message: message,
          website: String(data.get("website") || ""),
          "cf-turnstile-response": token
        })
      })
        .then(function (response) {
          return response.json().catch(function () { return {}; }).then(function (body) {
            return { ok: response.ok, status: response.status, body: body };
          });
        })
        .then(function (result) {
          resetWidget();
          if (result.ok && result.body.success) {
            contactForm.reset();
            showToast("Message sent — we'll be in touch soon");
            restoreButton();
          } else if (result.status === 403) {
            showToast("Verification failed — please try again");
            restoreButton();
          } else if (result.status === 404 || result.status === 405) {
            mailtoFallback("site email service not deployed");
            restoreButton();
          } else {
            mailtoFallback(result.body.error || "service unavailable");
            restoreButton();
          }
        })
        .catch(function () {
          resetWidget();
          mailtoFallback("network error");
          restoreButton();
        });
    });
  }

  /* ---------- Tier 1 work effects (deferred, motion-safe, transform/opacity only) ---------- */
  var motionOK = supportsMotion();
  var finePointer = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* Stacking cards: scale the card being covered as the next one slides over it */
  var stackCards = Array.prototype.slice.call(document.querySelectorAll(".work-stack .work-card"));
  if (stackCards.length > 1 && motionOK) {
    var stackTicking = false;
    var updateStack = function () {
      stackTicking = false;
      var desktop = window.innerWidth >= 761 && window.innerHeight >= 620;
      stackCards.forEach(function (card, i) {
        if (!desktop || i === stackCards.length - 1) { card.style.removeProperty("--p"); return; }
        var cur = card.getBoundingClientRect();
        var next = stackCards[i + 1].getBoundingClientRect();
        var span = Math.max(1, cur.height);
        var p = Math.min(1, Math.max(0, (cur.bottom - next.top) / span));
        card.style.setProperty("--p", p.toFixed(3));
      });
    };
    var queueStack = function () {
      if (stackTicking) return;
      stackTicking = true;
      window.requestAnimationFrame(updateStack);
    };
    window.addEventListener("scroll", queueStack, { passive: true });
    window.addEventListener("resize", queueStack);
    updateStack();
  }

  /* Image accordion: single-open, keyboard arrows + Home/End */
  var accRoot = document.querySelector("[data-accordion]");
  if (accRoot) {
    var accItems = Array.prototype.slice.call(accRoot.querySelectorAll(".acc-item"));
    var accTriggers = accItems.map(function (item) { return item.querySelector(".acc-trigger"); });
    var openAcc = function (index, moveFocus) {
      accItems.forEach(function (item, i) {
        var on = i === index;
        item.classList.toggle("is-open", on);
        if (accTriggers[i]) accTriggers[i].setAttribute("aria-expanded", String(on));
      });
      if (moveFocus && accTriggers[index]) accTriggers[index].focus();
    };
    accTriggers.forEach(function (btn, i) {
      if (!btn) return;
      btn.addEventListener("click", function () {
        if (!accItems[i].classList.contains("is-open")) openAcc(i, false);
      });
      btn.addEventListener("keydown", function (e) {
        var next = -1;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % accTriggers.length;
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + accTriggers.length) % accTriggers.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = accTriggers.length - 1;
        if (next >= 0) { e.preventDefault(); openAcc(next, true); }
      });
    });
  }

  /* Horizontal rail: native scroll-snap + prev/next buttons */
  var rail = document.getElementById("work-rail");
  if (rail) {
    var railPrev = document.querySelector("[data-rail-prev]");
    var railNext = document.querySelector("[data-rail-next]");
    var railStep = function () { return Math.max(220, Math.round(rail.clientWidth * 0.7)); };
    var updateRail = function () {
      var max = rail.scrollWidth - rail.clientWidth - 2;
      if (railPrev) railPrev.disabled = rail.scrollLeft <= 2;
      if (railNext) railNext.disabled = rail.scrollLeft >= max;
    };
    var railScroll = function (dir) {
      if (rail.scrollBy) rail.scrollBy({ left: dir * railStep(), behavior: motionOK ? "smooth" : "auto" });
      else rail.scrollLeft += dir * railStep();
    };
    if (railPrev) railPrev.addEventListener("click", function () { railScroll(-1); });
    if (railNext) railNext.addEventListener("click", function () { railScroll(1); });
    rail.addEventListener("scroll", updateRail, { passive: true });
    window.addEventListener("resize", updateRail);
    updateRail();
  }

  /* Hover preview: floating peek that follows the cursor over case-study cards */
  var peek = document.getElementById("work-peek");
  var stackRoot = document.querySelector(".work-stack");
  if (peek && stackRoot && finePointer && motionOK) {
    var peekName = peek.querySelector(".work-peek-name");
    var peekType = peek.querySelector(".work-peek-type");
    var peekCta = peek.querySelector(".work-peek-cta");
    var peekX = 0, peekY = 0, targetX = 0, targetY = 0, peekRaf = 0, peekOn = false;
    var peekW = 236, peekH = 210;
    var peekTick = function () {
      peekRaf = 0;
      peekX += (targetX - peekX) * 0.24;
      peekY += (targetY - peekY) * 0.24;
      peek.style.transform = "translate3d(" + Math.round(peekX) + "px," + Math.round(peekY) + "px,0)";
      if (peekOn && (Math.abs(targetX - peekX) > 0.6 || Math.abs(targetY - peekY) > 0.6)) {
        peekRaf = window.requestAnimationFrame(peekTick);
      }
    };
    var hidePeek = function () {
      peekOn = false;
      peek.classList.remove("is-on");
    };
    stackRoot.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var card = e.target && e.target.closest ? e.target.closest(".work-card") : null;
      if (!card) { hidePeek(); return; }
      if (!peekOn) {
        peekName.textContent = card.getAttribute("data-peek") || "";
        peekType.textContent = card.getAttribute("data-peek-type") || "";
        peekCta.textContent = card.getAttribute("data-peek-cta") || "";
        peek.setAttribute("data-kind", card.getAttribute("data-peek-kind") || "");
        peekX = targetX = e.clientX + 24;
        peekY = targetY = e.clientY + 24;
        peekOn = true;
        peek.classList.add("is-on");
      }
      targetX = e.clientX + 24;
      targetY = e.clientY + 24;
      if (targetX + peekW > window.innerWidth - 12) targetX = e.clientX - peekW - 20;
      if (targetY + peekH > window.innerHeight - 12) targetY = e.clientY - peekH - 20;
      if (targetY < 12) targetY = 12;
      if (!peekRaf) peekRaf = window.requestAnimationFrame(peekTick);
    }, { passive: true });
    stackRoot.addEventListener("pointerleave", hidePeek);
    window.addEventListener("scroll", function () { if (peekOn) hidePeek(); }, { passive: true });
  }

  /* Text scramble: hero eyebrow + <h1> word settle on load; #build labels settle on scroll into view */
  var scrambleEls = Array.prototype.slice.call(document.querySelectorAll("[data-scramble]"));
  if (scrambleEls.length && motionOK) {
    var GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&*+/<>";
    var scrambleRun = function (el) {
      if (el.getAttribute("data-scrambling") === "1") return;
      var finalText = el.getAttribute("data-scramble") || el.textContent;
      var box = el.getBoundingClientRect();
      var lockWidth = box.width > 0 && (el.classList.contains("scramble") || el.hasAttribute("data-scramble-view"));
      el.setAttribute("data-scrambling", "1");
      if (lockWidth) el.style.width = Math.ceil(box.width) + "px";
      var startedAt = 0;
      var tick = function (ts) {
        if (!startedAt) startedAt = ts;
        var t = Math.min(1, (ts - startedAt) / 640);
        var out = "";
        for (var i = 0; i < finalText.length; i++) {
          var ch = finalText.charAt(i);
          if (ch === " ") { out += " "; continue; }
          if (t >= (i / finalText.length) * 0.68 + 0.3) out += ch;
          else out += GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length));
        }
        el.textContent = out;
        if (t < 1) window.requestAnimationFrame(tick);
        else {
          el.textContent = finalText;
          el.style.width = "";
          el.removeAttribute("data-scrambling");
        }
      };
      window.requestAnimationFrame(tick);
    };
    var scrambleSafe = function (el) {
      try { scrambleRun(el); } catch (e) {
        el.textContent = el.getAttribute("data-scramble") || el.textContent;
        el.style.width = "";
        el.removeAttribute("data-scrambling");
      }
    };
    var loadScramble = scrambleEls.filter(function (el) { return !el.hasAttribute("data-scramble-view"); });
    var viewScramble = scrambleEls.filter(function (el) { return el.hasAttribute("data-scramble-view"); });
    var startScramble = function () {
      window.setTimeout(function () { loadScramble.forEach(scrambleSafe); }, 140);
    };
    if (document.readyState === "complete") startScramble();
    else window.addEventListener("load", startScramble);
    if (viewScramble.length) {
      if ("IntersectionObserver" in window) {
        var scrambleObserver = new IntersectionObserver(function (entries, observer) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              scrambleSafe(entry.target);
              observer.unobserve(entry.target);
            }
          });
        }, { rootMargin: "0px 0px -10% 0px", threshold: .6 });
        viewScramble.forEach(function (el) { scrambleObserver.observe(el); });
      } else {
        viewScramble.forEach(scrambleSafe);
      }
    }
  }

  /* Split-text + mask: #work heading words rise out of a clipped line */
  var splitEls = Array.prototype.slice.call(document.querySelectorAll("[data-split]"));
  if (splitEls.length && motionOK) {
    var splitWords = function (rootEl) {
      var idx = 0;
      var walk = function (node) {
        Array.prototype.slice.call(node.childNodes).forEach(function (kid) {
          if (kid.nodeType === 3) {
            var parts = kid.nodeValue.split(/(\s+)/);
            var frag = document.createDocumentFragment();
            parts.forEach(function (part) {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
              var w = document.createElement("span");
              w.className = "split-w";
              var i = document.createElement("span");
              i.className = "split-i";
              i.style.setProperty("--wi", String(idx++));
              i.textContent = part;
              w.appendChild(i);
              frag.appendChild(w);
            });
            node.replaceChild(frag, kid);
          } else if (kid.nodeType === 1 && kid.tagName !== "BR") {
            walk(kid);
          }
        });
      };
      walk(rootEl);
      rootEl.classList.add("split-ready");
      return idx;
    };
    var splitArmed = [];
    splitEls.forEach(function (el) { if (splitWords(el) > 0) splitArmed.push(el); });
    if (splitArmed.length) {
      if ("IntersectionObserver" in window) {
        var splitObserver = new IntersectionObserver(function (entries, observer) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-in");
              observer.unobserve(entry.target);
            }
          });
        }, { rootMargin: "0px 0px -10% 0px", threshold: .35 });
        splitArmed.forEach(function (el) { splitObserver.observe(el); });
      } else {
        splitArmed.forEach(function (el) { el.classList.add("is-in"); });
      }
    }
  }

  /* Liquid + ripple: one element only — the hero primary CTA */
  var liquidCta = document.querySelector("[data-liquid]");
  if (liquidCta && motionOK) {
    var rippleHost = liquidCta.querySelector(".cta-ripples");
    var turbEl = document.getElementById("hs-turb");
    var dispEl = document.getElementById("hs-disp");
    var liquidRaf = 0, liquidStart = 0, liquidOn = false;
    var liquidFrame = function (ts) {
      if (!liquidOn) { liquidRaf = 0; return; }
      if (!liquidStart) liquidStart = ts;
      var t = (ts - liquidStart) / 1000;
      if (turbEl) turbEl.setAttribute("baseFrequency", (0.014 + Math.sin(t * 1.9) * 0.006).toFixed(4) + " " + (0.022 + Math.cos(t * 1.4) * 0.008).toFixed(4));
      if (dispEl) dispEl.setAttribute("scale", (16 + Math.sin(t * 2.6) * 6).toFixed(1));
      liquidRaf = window.requestAnimationFrame(liquidFrame);
    };
    var liquidEnter = function () {
      if (!finePointer) return;
      liquidOn = true; liquidStart = 0;
      liquidCta.classList.add("is-liquid");
      if (!liquidRaf) liquidRaf = window.requestAnimationFrame(liquidFrame);
    };
    var liquidLeave = function () {
      liquidOn = false;
      liquidCta.classList.remove("is-liquid");
    };
    var spawnRipple = function (e) {
      if (!rippleHost) return;
      var r = liquidCta.getBoundingClientRect();
      var hasPoint = e && typeof e.clientX === "number" && (e.clientX || e.clientY);
      var x = hasPoint ? e.clientX - r.left : r.width / 2;
      var y = hasPoint ? e.clientY - r.top : r.height / 2;
      var dx = Math.max(x, r.width - x), dy = Math.max(y, r.height - y);
      var rip = document.createElement("span");
      rip.className = "cta-ripple";
      rip.style.left = Math.round(x) + "px";
      rip.style.top = Math.round(y) + "px";
      rip.style.setProperty("--rs", String(Math.ceil((Math.sqrt(dx * dx + dy * dy) * 2) / 12) + 1));
      rippleHost.appendChild(rip);
      var drop = function () { if (rip.parentNode) rip.parentNode.removeChild(rip); };
      rip.addEventListener("animationend", drop);
      window.setTimeout(drop, 1100);
    };
    liquidCta.addEventListener("pointerenter", function (e) {
      if (e.pointerType === "touch") return;
      liquidEnter();
      spawnRipple(e);
    });
    liquidCta.addEventListener("pointerleave", liquidLeave);
    liquidCta.addEventListener("pointerdown", function (e) { spawnRipple(e); });
    liquidCta.addEventListener("focus", function () {
      if (!finePointer) return;
      liquidOn = true; liquidStart = 0;
      liquidCta.classList.add("is-liquid");
      if (!liquidRaf) liquidRaf = window.requestAnimationFrame(liquidFrame);
    });
    liquidCta.addEventListener("blur", liquidLeave);
  }

  /* Ambient replay: keep the motion effects visible by replaying one on-screen
     effect at a time. Paused when the tab is hidden; disabled under reduced motion. */
  if (motionOK) {
    var loopItems = [];
    scrambleEls.forEach(function (el) { loopItems.push({ el: el, kind: "scramble" }); });
    if (typeof splitArmed !== "undefined") {
      splitArmed.forEach(function (el) { loopItems.push({ el: el, kind: "split" }); });
    }
    if (liquidCta) loopItems.push({ el: liquidCta, kind: "liquid" });

    var onScreen = [];
    if ("IntersectionObserver" in window) {
      var loopObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var item = null;
          for (var i = 0; i < loopItems.length; i++) {
            if (loopItems[i].el === entry.target) { item = loopItems[i]; break; }
          }
          if (!item) return;
          var at = onScreen.indexOf(item);
          if (entry.isIntersecting && entry.intersectionRatio >= 0.2) {
            if (at === -1) onScreen.push(item);
          } else if (at !== -1) {
            onScreen.splice(at, 1);
          }
        });
      }, { threshold: [0, 0.2, 0.5] });
      loopItems.forEach(function (item) { loopObserver.observe(item.el); });
    }

    var replayFx = function (item) {
      if (!item) return;
      if (item.kind === "scramble") {
        if (item.el.getAttribute("data-scrambling") !== "1") scrambleSafe(item.el);
      } else if (item.kind === "split") {
        item.el.classList.remove("is-in");
        void item.el.offsetWidth;
        item.el.classList.add("is-in");
        var peekLoop = document.querySelector(".work-peek");
        if (peekLoop) { peekLoop.classList.remove("is-on"); window.setTimeout(function () { peekLoop.classList.add("is-on"); }, 140); }
      } else if (item.kind === "liquid") {
        liquidEnter();
        spawnRipple(null);
        window.setTimeout(liquidLeave, 1300);
      }
    };

    var loopCursor = 0;
    window.hsMotionLoop = true;
    window.setInterval(function () {
      if (document.hidden || window.hsMotionLoop === false || !onScreen.length) return;
      replayFx(onScreen[loopCursor % onScreen.length]);
      loopCursor++;
    }, 2200);
  }

})();
