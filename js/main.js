/* UpPro Group — umumiy skript: menyu, animatsiyalar, raqamlar, loyihalar holati */
(function () {
  "use strict";
  var doc = document, body = doc.body;

  // Telegram aloqa havolalari bitta joydan (config.js)
  var cfg = window.UPPRO_CONFIG || {};
  if (cfg.CONTACT_TG) {
    doc.querySelectorAll("[data-contact]").forEach(function (a) { a.href = cfg.CONTACT_TG; });
  }

  // ---------- Orqa fon: aurora nurlari + zarrachalar ----------
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fx = doc.createElement("div");
  fx.className = "bg-fx";
  fx.setAttribute("aria-hidden", "true");
  fx.innerHTML = '<span class="orb o1"></span><span class="orb o2"></span><span class="orb o3"></span><canvas></canvas>';
  body.insertBefore(fx, body.firstChild);

  var cv = fx.querySelector("canvas"), ctx = cv.getContext && cv.getContext("2d");
  if (ctx && !reduceMotion) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), W = 0, H = 0, pts = [], mouse = { x: -9999, y: -9999 };
    var LINK = 130;
    function resize() {
      W = window.innerWidth; H = window.innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(90, (W * H) / 16000));
      pts = [];
      for (var i = 0; i < n; i++) {
        pts.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .25, vy: (Math.random() - .5) * .25,
                   r: Math.random() * 1.4 + .4, tw: Math.random() * Math.PI * 2 });
      }
    }
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", function (e) { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
    var running = true;
    doc.addEventListener("visibilitychange", function () { running = !doc.hidden; if (running) requestAnimationFrame(frame); });
    function frame() {
      if (!running) return;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        p.x += p.vx; p.y += p.vy; p.tw += .02;
        if (p.x < -10) p.x = W + 10; else if (p.x > W + 10) p.x = -10;
        if (p.y < -10) p.y = H + 10; else if (p.y > H + 10) p.y = -10;
        // sichqoncha yaqinida zarrachalar biroz qochadi
        var mx = p.x - mouse.x, my = p.y - mouse.y, md = mx * mx + my * my;
        if (md < 14400) { var f = (1 - md / 14400) * .6; p.x += mx / 60 * f; p.y += my / 60 * f; }
        for (var j = i + 1; j < pts.length; j++) {
          var q = pts[j], dx = p.x - q.x, dy = p.y - q.y, d = dx * dx + dy * dy;
          if (d < LINK * LINK) {
            ctx.strokeStyle = "rgba(120,160,255," + (0.13 * (1 - Math.sqrt(d) / LINK)) + ")";
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          }
        }
        ctx.fillStyle = "rgba(200,220,255," + (0.35 + Math.sin(p.tw) * 0.25) + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // Kartochkalar: sichqoncha ortidan yorug'lik
  doc.addEventListener("pointermove", function (e) {
    var c = e.target.closest && e.target.closest(".card");
    if (!c) return;
    var r = c.getBoundingClientRect();
    c.style.setProperty("--mx", (e.clientX - r.left) + "px");
    c.style.setProperty("--my", (e.clientY - r.top) + "px");
  }, { passive: true });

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
