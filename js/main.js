/* UpPro Group — umumiy skript: menyu, animatsiyalar, raqamlar, loyihalar holati */
(function () {
  "use strict";
  var doc = document, body = doc.body;

  // Telegram aloqa havolalari bitta joydan (config.js)
  var cfg = window.UPPRO_CONFIG || {};
  if (cfg.CONTACT_TG) {
    doc.querySelectorAll("[data-contact]").forEach(function (a) { a.href = cfg.CONTACT_TG; });
  }

  // Header: pastga tushganda oq fonli bo'ladi
  var header = doc.querySelector(".header");
  function onScroll() {
    var y = window.scrollY || 0;
    if (header) header.classList.toggle("is-solid", y > 20);
    var mcta = doc.querySelector(".mobile-cta");
    if (mcta) mcta.classList.toggle("is-shown", y > 500);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Mobil menyu
  var burger = doc.querySelector(".burger");
  if (burger) {
    burger.addEventListener("click", function () {
      var open = body.classList.toggle("menu-open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
    doc.querySelectorAll(".mobile-menu a").forEach(function (a) {
      a.addEventListener("click", function () { body.classList.remove("menu-open"); });
    });
    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { body.classList.remove("menu-open"); burger.setAttribute("aria-expanded", "false"); }
    });
  }

  // Ko'rinishga kirganda paydo bo'lish
  var revealEls = doc.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("is-in"); });
  }

  // Raqamlar sanog'i: <b data-count="3870" data-suffix="+">
  var counters = doc.querySelectorAll("[data-count]");
  function animateCount(el) {
    var target = parseFloat(el.getAttribute("data-count")), suffix = el.getAttribute("data-suffix") || "";
    var start = null, dur = 1600;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1), eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased).toLocaleString("ru-RU").replace(/,/g, " ") + suffix;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if ("IntersectionObserver" in window && counters.length) {
    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { animateCount(en.target); co.unobserve(en.target); }
      });
    }, { threshold: 0.5 });
    counters.forEach(function (el) { co.observe(el); });
  }

  // Yil
  doc.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  // Loyihalar jonli holati: server.py /api/status (statik hostingda badge yashirin qoladi)
  var badges = doc.querySelectorAll("[data-status]");
  if (badges.length && cfg.API_STATUS && window.fetch) {
    fetch(cfg.API_STATUS, { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        var items = (data && data.items) || {};
        badges.forEach(function (el) {
          var it = items[el.getAttribute("data-status")];
          if (!it) return;
          el.classList.toggle("is-up", !!it.up);
          el.classList.toggle("is-down", !it.up);
          el.querySelector("span").textContent = it.up ? "Ishlayapti" : "Texnik ishlar";
          el.hidden = false;
        });
      })
      .catch(function () { /* holat olinmadi — badge ko'rsatilmaydi */ });
  }
})();
