/* thé Sip & Soul: landing page motion (hero entrance, scroll linked background, parallax, tilt) */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(pointer: fine)").matches;
  requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add("hero-ready"); }); });
  Array.prototype.forEach.call(doc.querySelectorAll("[data-stagger]"), function (g) {
    Array.prototype.forEach.call(g.querySelectorAll(":scope > .reveal"), function (el, i) { el.style.transitionDelay = Math.min(i * 90, 450) + "ms"; });
  });
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { threshold: 0.3 });
    Array.prototype.forEach.call(doc.querySelectorAll(".draw"), function (el) { io.observe(el); });
  }
  if (reduce) return;
  var EM = "#0F5C45", TG = "#F28C28";
  var shapes = {
    pearl: function (c) { return '<svg width="28" height="28" viewBox="0 0 28 28"><circle cx="14" cy="14" r="12" fill="' + c + '"/><circle cx="10" cy="9" r="3" fill="#fff" opacity=".45"/></svg>'; },
    leaf: function (c) { return '<svg width="44" height="44" viewBox="0 0 44 44"><path d="M4 40C4 18 18 4 40 4c0 22-14 36-36 36Z" fill="none" stroke="' + c + '" stroke-width="2"/><path d="M6 38 30 14" stroke="' + c + '" stroke-width="1.5"/></svg>'; },
    sprout: function (c) { return '<svg width="48" height="48" viewBox="0 0 40 40"><path d="M20 36V20" stroke="' + c + '" stroke-width="2" stroke-linecap="round"/><path d="M20 21C20 12 13 6 4 6c0 9 7 15 16 15Z" fill="' + c + '"/><path d="M20 18c0-8 6-13 15-13 0 8-6 13-15 13Z" fill="' + c + '"/></svg>'; },
    ice: function (c) { return '<svg width="40" height="40" viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="8" fill="none" stroke="' + c + '" stroke-width="2"/><path d="M12 12h8" stroke="' + c + '" stroke-width="2" stroke-linecap="round"/></svg>'; },
    drop: function (c) { return '<svg width="28" height="36" viewBox="0 0 24 32"><path d="M12 2C12 2 3 14 3 20a9 9 0 0 0 18 0C21 14 12 2 12 2Z" fill="' + c + '"/></svg>'; },
    bean: function (c) { return '<svg width="32" height="40" viewBox="0 0 32 40"><ellipse cx="16" cy="20" rx="12" ry="17" fill="none" stroke="' + c + '" stroke-width="2"/><path d="M16 4c-6 10 6 22 0 32" fill="none" stroke="' + c + '" stroke-width="2"/></svg>'; }
  };
  var plan = [["pearl", EM, .10], ["leaf", EM, .14], ["pearl", TG, .22], ["sprout", EM, .10], ["ice", EM, .12], ["drop", TG, .20], ["bean", EM, .12], ["pearl", EM, .08],
    ["leaf", TG, .22], ["pearl", TG, .18], ["ice", EM, .10], ["sprout", TG, .18], ["drop", EM, .10], ["pearl", EM, .12], ["bean", TG, .20], ["leaf", EM, .10]];
  var layer = doc.querySelector(".bg-motion"), small = window.innerWidth < 768, seed = 7, items = [];
  function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
  if (layer) plan.slice(0, small ? 9 : 16).forEach(function (p, i) {
    var el = doc.createElement("span"); el.className = "bg-item"; el.innerHTML = shapes[p[0]](p[1]); el.style.opacity = p[2];
    var svg = el.firstChild;
    svg.style.setProperty("--t", (9 + rnd() * 9).toFixed(1) + "s"); svg.style.setProperty("--dx", Math.round(rnd() * 40 - 20) + "px");
    svg.style.setProperty("--dy", Math.round(-10 - rnd() * 30) + "px"); svg.style.setProperty("--rot", Math.round(rnd() * 60 - 30) + "deg");
    svg.style.animationDelay = (-rnd() * 10).toFixed(1) + "s";
    layer.appendChild(el);
    items.push({ el: el, x: (i % 2 ? 0.55 : 0.02) + rnd() * 0.43, y: rnd(), depth: 0.15 + rnd() * 0.45, spin: (rnd() - 0.5) * 0.12, sc: 0.7 + rnd() * 0.9 });
  });
  var heroImg = doc.querySelector("[data-hero-img]"), pars = Array.prototype.slice.call(doc.querySelectorAll("[data-par]")), ticking = false;
  function frame() {
    ticking = false;
    var sy = window.scrollY, W = window.innerWidth, H = window.innerHeight, span = H + 160;
    items.forEach(function (it) {
      var y = ((it.y * span - sy * it.depth) % span + span) % span - 80;
      it.el.style.transform = "translate3d(" + (it.x * W).toFixed(1) + "px," + y.toFixed(1) + "px,0) rotate(" + (sy * it.spin).toFixed(1) + "deg) scale(" + it.sc.toFixed(2) + ")";
    });
    if (sy < H * 1.4) {
      if (heroImg) heroImg.style.transform = "translate3d(0," + (sy * 0.08).toFixed(1) + "px,0) scale(1.12)";
      pars.forEach(function (p) { p.style.transform = "translate3d(0," + (sy * +p.dataset.par).toFixed(1) + "px,0)"; });
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener("scroll", onScroll, { passive: true }); window.addEventListener("resize", onScroll); frame();
  var tilt = doc.querySelector("[data-tilt]");
  if (tilt && fine) {
    var tt = false, mx = 0, my = 0;
    tilt.addEventListener("pointermove", function (e) {
      var r = tilt.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - 0.5; my = (e.clientY - r.top) / r.height - 0.5;
      if (!tt) { tt = true; requestAnimationFrame(function () { tt = false; tilt.style.transform = "perspective(1200px) rotateY(" + (mx * 6).toFixed(2) + "deg) rotateX(" + (-my * 6).toFixed(2) + "deg)"; }); }
    });
    tilt.addEventListener("pointerleave", function () { tilt.style.transform = ""; });
  }
})();
