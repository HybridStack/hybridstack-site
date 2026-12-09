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

      fetch("https://hybridstack-contact.tariq51257.workers.dev", {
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
})();
