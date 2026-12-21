/* thé Sip & Soul: shared site behaviour
   nav, reveals, tagline, live menu from the CRM (Supabase), cart, checkout (pickup or delivery),
   order placement, confirmation with tracking link, invoice and loyalty status. */
(function () {
  "use strict";
  var D = window.SIPSOUL, CFG = window.SIPSOUL_CONFIG || {};
  var LIVE = !!(CFG.supabaseUrl && CFG.supabaseAnonKey);
  var API = (CFG.supabaseUrl || "").replace(/\/$/, "");
  var doc = document, root = doc.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, el) { return (el || doc).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); };
  var rupee = function (n) { return "\u20B9" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 }); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var slug = function (s) { return String(s).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); };

  /* ---------- API ---------- */
  function rpc(name, args) {
    return fetch(API + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: { apikey: CFG.supabaseAnonKey, Authorization: "Bearer " + CFG.supabaseAnonKey, "Content-Type": "application/json" },
      body: JSON.stringify(args || {})
    }).then(function (r) { if (!r.ok) throw new Error("Request failed (" + r.status + ")"); return r.json(); });
  }
  function fn(name, body) {
    return fetch(API + "/functions/v1/" + name, {
      method: "POST",
      headers: { apikey: CFG.supabaseAnonKey, Authorization: "Bearer " + CFG.supabaseAnonKey, "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j.__status = r.status; return j; }); });
  }

  /* ---------- menu model (live or fallback) ---------- */
  var M = { categories: [], items: {}, bySlug: {}, addOns: [], settings: {}, live: false };
  function fallbackModel() {
    var c = D.config;
    M.settings = { business_name: c.name, phone: c.phoneDisplay, whatsapp: c.whatsapp, email: c.email, address_line: c.area + ", " + c.city, city: c.city,
      open_time: "10:00", close_time: "21:00", pickup_enabled: true, delivery_enabled: true, delivery_fee: 0, free_delivery_above: null, min_order_amount: 0,
      upi_enabled: false, cod_enabled: true, welcome_stamps: 2, reward_threshold: 7, tax_enabled: false, delivery_pincodes: [] };
    M.addOns = D.addOns.map(function (a) { return { id: a.id, name: a.name, price: a.price }; });
    M.categories = D.categories.map(function (c) {
      return { id: c.id, name: c.name, drink: c.drink, image: c.image, blurb: c.blurb, items: c.items.map(function (r) {
        return { id: slug(r[0]), slug: slug(r[0]), name: r[0], price: r[1], desc: r[2], cat: c.id, drink: c.drink, availability: "AVAILABLE", orderable: true, diet: "VEG" };
      }) };
    });
  }
  function liveModel(data) {
    M.settings = data.settings || {};
    M.addOns = data.addons || [];
    M.categories = (data.categories || []).map(function (c) {
      return { id: c.slug, uuid: c.id, name: c.name, drink: c.is_drink, image: c.image_url, blurb: c.description, items: (c.products || []).map(function (p) {
        return { id: p.id, slug: p.slug, name: p.name, price: Number(p.price), original: p.original_price ? Number(p.original_price) : null, desc: p.description, image: p.image_url,
          size: p.size_label, diet: p.diet, cat: c.slug, drink: c.is_drink, availability: p.availability, orderable: p.orderable };
      }) };
    });
    M.live = true;
  }
  function index() {
    M.items = {}; M.bySlug = {};
    M.categories.forEach(function (c) {
      c.from = c.items.length ? Math.min.apply(null, c.items.map(function (i) { return i.price; })) : 0;
      c.items.forEach(function (i) { M.items[i.id] = i; M.bySlug[i.slug] = i; });
    });
  }
  function loadMenu(force) {
    if (!LIVE) { fallbackModel(); index(); return Promise.resolve(M); }
    var cached = null;
    try { cached = JSON.parse(sessionStorage.getItem("sipsoul_menu") || "null"); } catch (e) {}
    if (!force && cached && Date.now() - cached.t < 60000) { liveModel(cached.d); index(); return Promise.resolve(M); }
    return rpc("get_menu").then(function (d) {
      try { sessionStorage.setItem("sipsoul_menu", JSON.stringify({ t: Date.now(), d: d })); } catch (e) {}
      liveModel(d); index(); return M;
    }).catch(function (e) {
      console.warn("Live menu unavailable, using fallback", e);
      fallbackModel(); index(); M.offline = true; return M;
    });
  }
  D.model = M;
  D.ready = loadMenu();

  /* ---------- time helpers (kitchen time zone) ---------- */
  var TZ = "Asia/Kolkata";
  function nowParts() {
    var f = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date());
    var g = function (t) { return f.find(function (x) { return x.type === t; }).value; };
    return { y: g("year"), mo: g("month"), d: g("day"), mins: (+g("hour") % 24) * 60 + +g("minute") };
  }
  var hm = function (s, dflt) { var p = String(s || dflt).split(":"); return +p[0] * 60 + +(p[1] || 0); };
  function hours() { return { open: hm(M.settings.open_time, "10:00"), close: hm(M.settings.close_time, "21:00") }; }
  function isOpen() { var t = nowParts().mins, h = hours(); return t >= h.open && t < h.close; }
  function fmt(mins) { var h = Math.floor(mins / 60), m = mins % 60, ap = h >= 12 ? "PM" : "AM"; return (h % 12 || 12) + ":" + (m < 10 ? "0" : "") + m + " " + ap; }
  function iso(dayOffset, mins) {
    var p = nowParts(); var base = new Date(Date.UTC(+p.y, +p.mo - 1, +p.d + dayOffset));
    var ds = base.toISOString().slice(0, 10), h = Math.floor(mins / 60), m = mins % 60;
    return ds + "T" + (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m + ":00+05:30";
  }
  function slots() {
    var t = nowParts().mins, h = hours(), out = [], m;
    if (isOpen()) {
      out.push({ v: "", l: "As soon as possible" });
      for (m = Math.ceil((t + 30) / 15) * 15; m <= h.close - 15; m += 15) out.push({ v: iso(0, m), l: "Today, " + fmt(m) });
    } else if (t < h.open) {
      for (m = h.open + 15; m <= h.close - 15; m += 15) out.push({ v: iso(0, m), l: "Today, " + fmt(m) });
    }
    if (!isOpen() || out.length < 4) for (m = h.open + 15; m <= Math.min(h.open + 6 * 60, h.close - 15); m += 15) out.push({ v: iso(1, m), l: "Tomorrow, " + fmt(m) });
    return out;
  }
  function paintStatus() {
    var open = isOpen(), h = hours();
    $$("[data-status]").forEach(function (el) {
      el.classList.toggle("open", open);
      el.querySelector(".txt").textContent = open ? "Kitchen open now until " + fmt(h.close) : "Kitchen opens at " + fmt(h.open) + ". Preorder now";
    });
  }
  paintStatus();
  $$("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ---------- nav ---------- */
  var toggle = $(".menu-toggle");
  function setMenu(open) {
    root.classList.toggle("menu-open", open);
    if (toggle) { toggle.setAttribute("aria-expanded", open); toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu"); }
    var panel = $(".mobile-panel"); if (panel) panel.setAttribute("aria-hidden", !open);
    $$(".mobile-panel .m-link").forEach(function (a, i) { a.style.transitionDelay = open ? Math.min(i * 60, 400) + "ms" : "0ms"; a.tabIndex = open ? 0 : -1; });
    doc.body.style.overflow = open ? "hidden" : "";
  }
  if (toggle) {
    setMenu(false);
    toggle.addEventListener("click", function () { setMenu(!root.classList.contains("menu-open")); });
    $$(".mobile-panel a").forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
  }

  /* ---------- reveals ---------- */
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0.08 });
    $$(".reveal").forEach(function (el) { io.observe(el); });
  } else { $$(".reveal").forEach(function (el) { el.classList.add("in"); }); }

  /* ---------- tagline ---------- */
  var tag = $("[data-tagline]");
  if (tag) {
    var words = [];
    Array.prototype.slice.call(tag.childNodes).forEach(function (node) {
      var hl = node.nodeType === 1 && node.classList.contains("hl"), frag = doc.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(doc.createTextNode(" ")); return; }
        var s = doc.createElement("span"); s.className = "w" + (hl ? " hl" : ""); s.textContent = part; frag.appendChild(s); words.push(s);
      });
      tag.replaceChild(frag, node);
    });
    if (reduce) words.forEach(function (w) { w.classList.add("on"); });
    else {
      var ticking = false, update = function () { ticking = false; var line = window.innerHeight * 0.62; words.forEach(function (w) { w.classList.toggle("on", w.getBoundingClientRect().top < line); }); };
      window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
      update();
    }
  }
  var track = $(".reviews-track");
  $$("[data-rev]").forEach(function (b) { b.addEventListener("click", function () { track.scrollBy({ left: (+b.dataset.rev) * 380, behavior: reduce ? "auto" : "smooth" }); }); });
  var stampCard = $("[data-stamps]");
  if (stampCard && "IntersectionObserver" in window) {
    var sio = new IntersectionObserver(function (en) {
      if (!en[0].isIntersecting) return; sio.disconnect();
      $$("li[data-first]", stampCard).forEach(function (li, i) { setTimeout(function () { li.classList.add("filled"); }, reduce ? 0 : 300 + i * 260); });
    }, { threshold: 0.4 });
    sio.observe(stampCard);
  }

  /* ---------- cart ---------- */
  var KEY = "sipsoul_cart_v2", cart = [];
  try { cart = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { cart = []; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {} }
  function item(l) { return M.items[l.id] || M.bySlug[l.slug]; }
  function addOnById(id) { return M.addOns.filter(function (a) { return a.id === id; })[0]; }
  function unit(l) { var it = item(l); if (!it) return 0; return it.price + (l.addOns || []).reduce(function (s, a) { var x = addOnById(a); return s + (x ? Number(x.price) : 0); }, 0); }
  function count() { return cart.reduce(function (s, l) { return s + l.qty; }, 0); }
  function subtotal() { return cart.reduce(function (s, l) { return s + unit(l) * l.qty; }, 0); }
  function invalidLines() { return cart.filter(function (l) { var it = item(l); return !it || !it.orderable || (l.addOns || []).some(function (a) { return !addOnById(a); }); }); }
  function add(it, addOns, sweet) {
    addOns = (addOns || []).slice().sort(); sweet = sweet || "";
    var key = [it.id, addOns.join("+"), sweet].join("|");
    var ex = cart.filter(function (l) { return l.key === key; })[0];
    if (ex) ex.qty = Math.min(ex.qty + 1, 20); else cart.push({ key: key, id: it.id, slug: it.slug, qty: 1, addOns: addOns, sweet: sweet });
    save(); render(true); toast(it.name + " added to your order");
  }

  /* ---------- shell ---------- */
  var shell = doc.createElement("div");
  shell.innerHTML =
    '<div class="scrim" data-scrim></div>' +
    '<aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title" aria-hidden="true">' +
      '<header><h2 id="cart-title" class="heading-6">Your order</h2><button type="button" class="icon-btn" data-close aria-label="Close order"><i class="ph ph-x" aria-hidden="true"></i></button></header>' +
      '<div class="body" data-cart-body></div><footer data-cart-foot></footer></aside>' +
    '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" aria-hidden="true" data-sheet></div>' +
    '<div class="toast" role="status" aria-live="polite"><i class="ph ph-check-circle" aria-hidden="true"></i><span class="body-4" data-toast></span></div>' +
    '<div class="cart-bar"><button type="button" class="btn btn-primary button-md" data-open-cart><span><i class="ph ph-bag" aria-hidden="true"></i> View order (<span data-count-text>0</span>)</span><span data-total-text>\u20B90</span></button></div>';
  doc.body.appendChild(shell);
  var scrim = $("[data-scrim]"), drawer = $(".drawer"), sheet = $("[data-sheet]"), lastFocus = null;
  var view = "cart", placed = null, busy = false, errorMsg = "", idem = null;

  function openLayer(el) { lastFocus = doc.activeElement; scrim.classList.add("show"); el.classList.add("show"); el.setAttribute("aria-hidden", "false"); doc.body.style.overflow = "hidden";
    setTimeout(function () { var f = el.querySelector("button, input, select, textarea"); if (f) f.focus(); }, 60); }
  function closeLayers() { scrim.classList.remove("show"); [drawer, sheet].forEach(function (el) { el.classList.remove("show"); el.setAttribute("aria-hidden", "true"); });
    doc.body.style.overflow = ""; if (lastFocus) lastFocus.focus(); if (view === "done") { view = "cart"; placed = null; render(); } }
  scrim.addEventListener("click", closeLayers);
  doc.addEventListener("keydown", function (e) { if (e.key === "Escape") { closeLayers(); if (root.classList.contains("menu-open")) setMenu(false); } });
  doc.addEventListener("click", function (e) {
    var t = e.target.closest("[data-open-cart]"); if (t) { e.preventDefault(); if (view !== "done") view = "cart"; render(); openLayer(drawer); return; }
    t = e.target.closest("[data-close]"); if (t) { closeLayers(); return; }
    t = e.target.closest("[data-add]"); if (t) {
      e.preventDefault();
      D.ready.then(function () {
        var it = M.items[t.dataset.add] || M.bySlug[t.dataset.add]; if (!it) return;
        if (!it.orderable) { toast(it.name + " is not available right now"); return; }
        if (it.drink && M.addOns.length) openSheet(it); else add(it);
      });
    }
  });
  var toastT;
  function toast(msg) { var t = $(".toast"); $("[data-toast]").textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("show"); }, 2400); }

  function openSheet(it) {
    var adds = M.addOns.map(function (a) { return '<label class="opt"><span class="l caption-1"><input type="checkbox" name="addon" value="' + esc(a.id) + '">' + esc(a.name) + '</span><span class="body-4">+' + rupee(a.price) + '</span></label>'; }).join("");
    var sw = D.sweetness.map(function (s, i) { return '<label class="opt"><span class="l caption-1"><input type="radio" name="sweet" value="' + esc(s) + '"' + (i === 0 ? " checked" : "") + '>' + esc(s) + '</span></label>'; }).join("");
    sheet.innerHTML = '<div class="grab" aria-hidden="true"></div>' +
      '<div style="display:grid;gap:var(--s50)"><p class="caption-3 accent">Make it yours</p><h2 id="sheet-title" class="heading-5">' + esc(it.name) + '</h2><p class="body-6 muted">' + esc(it.desc) + '</p></div>' +
      '<fieldset class="opt-group"><legend class="title-4" style="margin-bottom:var(--s75)">Add ons</legend>' + adds + '</fieldset>' +
      '<fieldset class="opt-group"><legend class="title-4" style="margin-bottom:var(--s75)">Sweetness</legend>' + sw + '</fieldset>' +
      '<div style="display:flex;gap:var(--s100)"><button type="button" class="btn btn-ghost button-md" data-close>Cancel</button>' +
      '<button type="button" class="btn btn-primary button-md" style="flex:1" data-confirm>Add to order \u00B7 <span data-sheet-price>' + rupee(it.price) + '</span></button></div>';
    var price = function () { return it.price + $$('input[name="addon"]:checked', sheet).reduce(function (s, c) { return s + Number(addOnById(c.value).price); }, 0); };
    sheet.onchange = function () { var p = $("[data-sheet-price]", sheet); if (p) p.textContent = rupee(price()); };
    $("[data-confirm]", sheet).addEventListener("click", function () {
      var a = $$('input[name="addon"]:checked', sheet).map(function (c) { return c.value; }), s = $('input[name="sweet"]:checked', sheet).value;
      closeLayers(); add(it, a, s === D.sweetness[0] ? "" : s);
    });
    openLayer(sheet);
  }

  /* ---------- checkout ---------- */
  var form = { fulfilment: "PICKUP", name: "", phone: "", email: "", line1: "", area: "", landmark: "", pincode: "", slot: "", instructions: "", pay: "", consent: false };
  try { var saved = JSON.parse(localStorage.getItem("sipsoul_customer") || "null"); if (saved) Object.keys(saved).forEach(function (k) { if (k in form) form[k] = saved[k]; }); } catch (e) {}
  function fees() {
    var S = M.settings, sub = subtotal(), fee = 0;
    if (form.fulfilment === "DELIVERY") fee = (S.free_delivery_above != null && sub >= Number(S.free_delivery_above)) ? 0 : Number(S.delivery_fee || 0);
    var tax = 0, total = sub + fee;
    if (S.tax_enabled && Number(S.tax_rate) > 0 && !S.prices_include_tax) { tax = Math.round((sub + fee) * Number(S.tax_rate)) / 100; total += tax; }
    return { sub: sub, fee: fee, tax: tax, total: total };
  }
  function cashLabel() { return form.fulfilment === "PICKUP" ? "Cash at pickup" : "Cash on delivery"; }
  function upiLink(amount) {
    var S = M.settings; if (!S.upi_id) return null;
    return "upi://pay?pa=" + encodeURIComponent(S.upi_id) + "&pn=" + encodeURIComponent(S.upi_payee_name || S.business_name || "Sip and Soul") + "&am=" + amount.toFixed(2) + "&cu=INR&tn=" + encodeURIComponent("Sip & Soul order");
  }
  function field(name, labelTxt, html, msg) { return '<div class="field" data-f="' + name + '"><label class="title-4" for="o-' + name + '">' + labelTxt + '</label>' + html + (msg ? '<p class="msg caption-2" id="e-' + name + '">' + msg + '</p>' : "") + '</div>'; }
  function input(name, attrs) { return '<input id="o-' + name + '" name="' + name + '" value="' + esc(form[name]) + '" ' + (attrs || "") + '>'; }

  function render(bump) {
    var n = count();
    $$("[data-cart-count]").forEach(function (el) { el.textContent = n; el.classList.toggle("has", n > 0); if (bump) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); } });
    $$("[data-cart-btn]").forEach(function (el) { el.setAttribute("aria-label", "Open your order, " + n + (n === 1 ? " item" : " items")); });
    root.classList.toggle("has-items", n > 0);
    $("[data-count-text]").textContent = n; $("[data-total-text]").textContent = rupee(subtotal());
    var body = $("[data-cart-body]"), foot = $("[data-cart-foot]"), S = M.settings;
    $("#cart-title").textContent = view === "done" ? "Order placed" : "Your order";

    if (view === "done" && placed) { renderDone(body, foot); return; }
    if (!n) {
      body.innerHTML = '<div class="empty"><i class="ph ph-cup" aria-hidden="true"></i><h3 class="heading-6">Your order is empty</h3><p class="body-6 muted">Pick a boba, a matcha or a cooler from the menu. Your first order earns ' + (S.welcome_stamps || 2) + ' loyalty stamps.</p><a class="btn btn-primary button-md" href="menu.html">Browse the menu</a></div>';
      foot.innerHTML = ""; return;
    }
    var f = fees(), bad = invalidLines();
    var lines = cart.map(function (l, i) {
      var it = item(l), extras = (l.addOns || []).map(function (a) { var x = addOnById(a); return x ? x.name : "Add on unavailable"; });
      if (l.sweet) extras.push(l.sweet);
      var off = !it || !it.orderable;
      return '<div class="line-item' + (off ? " bad" : "") + '"><div><p class="title-3">' + esc(it ? it.name : "Item no longer on the menu") + '</p>' +
        (off ? '<p class="caption-2" style="color:var(--danger)">Not available right now. Please remove it.</p>' : extras.length ? '<p class="caption-2 muted">' + esc(extras.join(", ")) + '</p>' : "") + '</div>' +
        '<p class="body-4">' + rupee(unit(l) * l.qty) + '</p>' +
        '<div class="qty" role="group" aria-label="Quantity"><button type="button" data-q="' + i + '" data-d="-1" aria-label="Remove one"><i class="ph ph-minus" aria-hidden="true"></i></button><span class="body-4">' + l.qty + '</span><button type="button" data-q="' + i + '" data-d="1" aria-label="Add one"' + (off ? " disabled" : "") + '><i class="ph ph-plus" aria-hidden="true"></i></button></div></div>';
    }).join("");
    var pickOk = S.pickup_enabled !== false, delOk = S.delivery_enabled !== false;
    if (form.fulfilment === "DELIVERY" && !delOk) form.fulfilment = "PICKUP";
    if (form.fulfilment === "PICKUP" && !pickOk) form.fulfilment = "DELIVERY";
    var upiOk = M.live && S.upi_enabled && S.upi_id, codOk = S.cod_enabled !== false;
    if (!form.pay || (form.pay === "UPI" && !upiOk) || (form.pay === "COD" && !codOk)) form.pay = upiOk ? "UPI" : "COD";
    var slotOpts = slots();
    if (form.slot && !slotOpts.some(function (s) { return s.v === form.slot; })) form.slot = "";
    var isDel = form.fulfilment === "DELIVERY";
    var deliveryInfo = Number(S.delivery_fee) > 0 ? rupee(S.delivery_fee) + " delivery" + (S.free_delivery_above ? ", free above " + rupee(S.free_delivery_above) : "") : "Delivery to your door";

    body.innerHTML = '<div>' + lines + '</div>' +
      (bad.length ? '<div class="notice err"><i class="ph ph-warning-circle" aria-hidden="true"></i><p class="body-6">Some items are no longer available. Remove them to continue.</p></div>' : "") +
      (!isOpen() ? '<div class="notice warn"><i class="ph ph-clock" aria-hidden="true"></i><p class="body-6">Our kitchen is closed right now. Choose a time and we will have it ready after we open.</p></div>' : "") +
      '<form novalidate data-order-form style="display:grid;gap:var(--s200)">' +
        '<h3 class="title-2">How would you like it?</h3>' +
        '<div class="seg" role="radiogroup" aria-label="Order type">' +
          '<label class="' + (pickOk ? "" : "disabled") + '"><input type="radio" name="fulfilment" value="PICKUP"' + (form.fulfilment === "PICKUP" ? " checked" : "") + (pickOk ? "" : " disabled") + '><span class="t title-4"><i class="ph ph-storefront" aria-hidden="true"></i>Pickup</span><span class="caption-5 muted">Collect from our ' + esc(S.address_line || "kitchen") + '</span></label>' +
          '<label class="' + (delOk ? "" : "disabled") + '"><input type="radio" name="fulfilment" value="DELIVERY"' + (isDel ? " checked" : "") + (delOk ? "" : " disabled") + '><span class="t title-4"><i class="ph ph-moped" aria-hidden="true"></i>Delivery</span><span class="caption-5 muted">' + esc(deliveryInfo) + '</span></label>' +
        '</div>' +
        '<h3 class="title-2">Your details</h3>' +
        field("name", "Full name", input("name", 'autocomplete="name" maxlength="80" required'), "Enter your name.") +
        '<div class="grid2">' +
          field("phone", "Mobile number", input("phone", 'inputmode="numeric" autocomplete="tel" placeholder="10 digit mobile" required'), "Enter a valid 10 digit mobile number.") +
          field("email", "Email (optional)", input("email", 'type="email" autocomplete="email" placeholder="For your invoice"'), "Check the email address.") +
        '</div>' +
        (isDel ?
          '<h3 class="title-2">Delivery address</h3>' +
          field("line1", "House, flat and street", input("line1", 'autocomplete="street-address" maxlength="200" required'), "Enter your house or flat number and street.") +
          '<div class="grid2">' + field("area", "Area or locality", input("area", 'autocomplete="address-level3" maxlength="80"'), "") +
            field("pincode", "Pincode", input("pincode", 'inputmode="numeric" maxlength="6" autocomplete="postal-code" required'), "Enter a 6 digit pincode.") + '</div>' +
          field("landmark", "Landmark (optional)", input("landmark", 'maxlength="80" placeholder="Near a well known place"'), "")
          : "") +
        field("slot", isDel ? "Delivery time" : "Pickup time", '<select id="o-slot" name="slot">' + slotOpts.map(function (s) { return '<option value="' + esc(s.v) + '"' + (s.v === form.slot ? " selected" : "") + '>' + esc(s.l) + '</option>'; }).join("") + '</select>', "Choose a time.") +
        field("instructions", isDel ? "Delivery instructions (optional)" : "Notes for the kitchen (optional)", '<textarea id="o-instructions" name="instructions" maxlength="300">' + esc(form.instructions) + '</textarea>', "") +
        '<h3 class="title-2">Payment</h3>' +
        '<div class="seg" role="radiogroup" aria-label="Payment method">' +
          '<label class="' + (upiOk ? "" : "disabled") + '"><input type="radio" name="pay" value="UPI"' + (form.pay === "UPI" ? " checked" : "") + (upiOk ? "" : " disabled") + '><span class="t title-4"><i class="ph ph-qr-code" aria-hidden="true"></i>UPI</span><span class="caption-5 muted">' + (upiOk ? "GPay, PhonePe, Paytm" : "Coming soon") + '</span></label>' +
          '<label class="' + (codOk ? "" : "disabled") + '"><input type="radio" name="pay" value="COD"' + (form.pay === "COD" ? " checked" : "") + (codOk ? "" : " disabled") + '><span class="t title-4"><i class="ph ph-money" aria-hidden="true"></i>Cash</span><span class="caption-5 muted">' + cashLabel() + '</span></label>' +
        '</div>' +
        (form.pay === "UPI" && upiOk ? '<div class="upi' + (S.upi_qr_url ? "" : " noqr") + '">' + (S.upi_qr_url ? '<img src="' + esc(S.upi_qr_url) + '" alt="UPI QR code for ' + esc(S.business_name) + '">' : "") +
          '<div style="display:grid;gap:var(--s50)"><p class="caption-1 muted">Pay ' + rupee(f.total) + ' to</p><p class="body-1">' + esc(S.upi_id) + '</p>' +
          '<button type="button" class="copy body-4" data-copy="' + esc(S.upi_id) + '"><i class="ph ph-copy" aria-hidden="true"></i>Copy UPI ID</button>' +
          '<a class="btn btn-ghost button-sm" style="justify-self:start" href="' + esc(upiLink(f.total)) + '">Open UPI app</a>' +
          '<p class="caption-5 muted">' + esc(S.payment_instructions || "Pay, then place your order. We confirm payment before preparing.") + '</p></div></div>' : "") +
        '<label class="consent body-6"><input type="checkbox" name="consent"' + (form.consent ? " checked" : "") + '> Send me offers from ' + esc(S.business_name || "Sip & Soul") + ' on WhatsApp. Optional.</label>' +
        '<div class="hp" aria-hidden="true"><label>Company<input name="company" tabindex="-1" autocomplete="off"></label></div>' +
        (CFG.turnstileSiteKey ? '<div class="cf-turnstile" data-sitekey="' + esc(CFG.turnstileSiteKey) + '"></div>' : "") +
      '</form>' +
      (errorMsg ? '<div class="notice err" role="alert"><i class="ph ph-warning-circle" aria-hidden="true"></i><p class="body-6">' + esc(errorMsg) + '</p></div>' : "");

    var minOk = !Number(S.min_order_amount) || f.sub >= Number(S.min_order_amount);
    foot.innerHTML = '<div class="sum body-6">' +
        '<div><span class="muted">Subtotal</span><span>' + rupee(f.sub) + '</span></div>' +
        (isDel ? '<div><span class="muted">Delivery</span><span>' + (f.fee ? rupee(f.fee) : "Free") + '</span></div>' : "") +
        (f.tax ? '<div><span class="muted">' + esc(S.tax_label || "GST") + '</span><span>' + rupee(f.tax) + '</span></div>' : "") +
      '</div>' +
      '<div class="totals"><span class="title-3">Total</span><span class="heading-6">' + rupee(f.total) + '</span></div>' +
      (!minOk ? '<p class="caption-2" style="color:var(--danger)">Minimum order is ' + rupee(S.min_order_amount) + '.</p>' : "") +
      '<button type="button" class="btn btn-primary btn-lg button-md" data-place' + (busy || bad.length || !minOk ? " disabled" : "") + '>' +
        (busy ? '<i class="ph ph-circle-notch spin-ico" aria-hidden="true"></i> Placing your order' : (M.live ? '<i class="ph ph-check-circle" aria-hidden="true"></i> Place order \u00B7 ' + rupee(f.total) : '<i class="ph ph-whatsapp-logo" aria-hidden="true"></i> Send order on WhatsApp')) + '</button>' +
      '<p class="caption-5 muted" style="text-align:center">' + (M.live ? "You will get an order number, a tracking link and your invoice right away." : "Online ordering is being set up. Your order opens in WhatsApp.") + '</p>';
    if (CFG.turnstileSiteKey && window.turnstile) { var w = $(".cf-turnstile", body); if (w) window.turnstile.render(w); }
  }

  function renderDone(body, foot) {
    var p = placed, S = M.settings, thr = p.reward_threshold || S.reward_threshold || 7, have = p.cycle_stamps || 0, stamps = "";
    for (var i = 0; i < thr; i++) stamps += '<i class="' + (i < have ? "on" : "") + '"></i>';
    var trackUrl = "track.html?t=" + encodeURIComponent(p.tracking_token);
    var invUrl = API + "/functions/v1/order-invoice?t=" + encodeURIComponent(p.tracking_token);
    var payLine = p.payment_method === "UPI" ? "UPI payment: we will confirm it shortly" : (p.fulfilment === "PICKUP" ? "Pay by cash at pickup" : "Pay by cash on delivery");
    body.innerHTML = '<div class="done"><span class="tick" aria-hidden="true"><i class="ph ph-check"></i></span>' +
      '<h3 class="heading-5">Thank you, ' + esc(form.name.split(" ")[0]) + '</h3>' +
      '<p class="body-6 muted">Your order <strong class="body-4">' + esc(p.order_number) + '</strong> is with our kitchen. We have sent the details to your WhatsApp number.</p>' +
      '<div class="card"><div class="totals"><span class="caption-1 muted">Total</span><span class="heading-6">' + rupee(p.total) + '</span></div>' +
        '<p class="body-6">' + (p.fulfilment === "PICKUP" ? "Pickup from our kitchen" : "Delivery to your address") + ', ' + esc(p.when) + '</p><p class="body-6 muted">' + payLine + '</p></div>' +
      '<div class="card"><p class="title-4">Loyalty card</p><div class="mini-stamps" aria-label="' + have + ' of ' + thr + ' stamps">' + stamps + '</div>' +
        '<p class="body-6 muted">' + (p.is_new_customer ? "Welcome. " + (p.welcome_stamps || 0) + " stamps are already on your card. " : "You have " + have + " of " + thr + " stamps. ") +
        "This order adds 1 stamp once it is " + (p.fulfilment === "PICKUP" ? "collected" : "delivered") + ". At " + thr + " stamps your next beverage is free." + '</p>' +
        (p.rewards_available > 0 ? '<p class="body-4" style="color:var(--tangerine-text)">You have a free beverage waiting. Mention it on your next order.</p>' : "") + '</div>' +
      '</div>';
    foot.innerHTML = '<a class="btn btn-primary btn-lg button-md" href="' + trackUrl + '"><i class="ph ph-map-pin-line" aria-hidden="true"></i> Track your order</a>' +
      (p.invoice_ready ? '<a class="btn btn-ghost button-md" href="' + invUrl + '" target="_blank" rel="noopener"><i class="ph ph-file-pdf" aria-hidden="true"></i> Download invoice</a>' : '<p class="caption-5 muted" style="text-align:center">Your invoice will appear on the tracking page in a minute.</p>');
  }

  doc.addEventListener("click", function (e) {
    var b = e.target.closest("[data-q]"); if (b) { var i = +b.dataset.q; cart[i].qty += +b.dataset.d; if (cart[i].qty <= 0) cart.splice(i, 1); if (cart[i] && cart[i].qty > 20) cart[i].qty = 20; save(); errorMsg = ""; render(); return; }
    var c = e.target.closest("[data-copy]"); if (c) { if (navigator.clipboard) navigator.clipboard.writeText(c.dataset.copy); toast("UPI ID copied"); return; }
    if (e.target.closest("[data-place]")) place();
  });
  function onField(e) {
    var f = e.target.closest("[data-order-form]"); if (!f) return;
    var t = e.target;
    if (t.name === "consent") form.consent = t.checked;
    else if (t.name && t.name in form) form[t.name] = t.value;
    else if (t.name === "pay") form.pay = t.value;
    var fl = t.closest(".field"); if (fl) fl.classList.remove("err");
    if (e.type === "change" && (t.name === "fulfilment" || t.name === "pay")) render();
  }
  doc.addEventListener("input", onField); doc.addEventListener("change", onField);

  function validate() {
    var errs = [], phone = form.phone.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
    if (form.name.trim().length < 2) errs.push("name");
    if (!/^[6-9]\d{9}$/.test(phone)) errs.push("phone");
    if (form.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) errs.push("email");
    if (form.fulfilment === "DELIVERY") {
      if (form.line1.trim().length < 5) errs.push("line1");
      if (!/^[1-9]\d{5}$/.test(form.pincode.trim())) errs.push("pincode");
    }
    $$(".field[data-f]").forEach(function (f) {
      var bad = errs.indexOf(f.dataset.f) > -1, inp = f.querySelector("input,select,textarea");
      f.classList.toggle("err", bad); if (!inp) return;
      inp.setAttribute("aria-invalid", bad); if (bad) inp.setAttribute("aria-describedby", "e-" + f.dataset.f); else inp.removeAttribute("aria-describedby");
    });
    if (errs.length) { var first = $(".field.err input, .field.err select"); if (first) first.focus(); }
    return errs.length ? null : phone;
  }
  function slotLabel() { var s = slots().filter(function (x) { return x.v === form.slot; })[0]; return s ? s.l.toLowerCase().replace(/^today, /, "today at ").replace(/^tomorrow, /, "tomorrow at ") : "as soon as possible"; }

  function place() {
    if (busy) return;
    var phone = validate(); if (!phone) return;
    try { localStorage.setItem("sipsoul_customer", JSON.stringify({ name: form.name, phone: form.phone, email: form.email, line1: form.line1, area: form.area, landmark: form.landmark, pincode: form.pincode, fulfilment: form.fulfilment })); } catch (e) {}
    if (!M.live) return whatsappFallback(phone);
    busy = true; errorMsg = ""; render();
    idem = idem || (window.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());
    var hp = $('input[name="company"]');
    var tsInput = $('[name="cf-turnstile-response"]');
    fn("place-order", {
      idempotency_key: idem, company: hp ? hp.value : "", captcha_token: tsInput ? tsInput.value : undefined,
      name: form.name.trim(), phone: phone, email: form.email.trim() || null,
      fulfilment: form.fulfilment, payment_method: form.pay, scheduled_for: form.slot || null,
      address: form.fulfilment === "DELIVERY" ? { line1: form.line1.trim(), area: form.area.trim(), landmark: form.landmark.trim(), pincode: form.pincode.trim(), city: M.settings.city || "" } : null,
      instructions: form.instructions.trim() || null, marketing_consent: !!form.consent,
      items: cart.map(function (l) { return { product_id: l.id, quantity: l.qty, addon_ids: l.addOns || [], sweetness: l.sweet || null }; })
    }).then(function (res) {
      busy = false;
      if (res.__status >= 400 || !res.order_number) {
        errorMsg = res.message || "We could not place your order. Please try again.";
        if (res.code === "PRODUCT_UNAVAILABLE" || res.code === "INSUFFICIENT_STOCK" || res.code === "ADDON_UNAVAILABLE") { loadMenu(true).then(function () { render(); }); }
        render(); return;
      }
      res.when = slotLabel();
      placed = res; idem = null; cart = []; save(); view = "done"; render();
      try { var hist = JSON.parse(localStorage.getItem("sipsoul_orders") || "[]"); hist.unshift({ n: res.order_number, t: res.tracking_token, at: Date.now() }); localStorage.setItem("sipsoul_orders", JSON.stringify(hist.slice(0, 10))); } catch (e) {}
    }).catch(function () { busy = false; errorMsg = "Network problem. Please check your connection and try again. You will not be charged twice."; render(); });
  }

  function whatsappFallback(phone) {
    var lines = cart.map(function (l) { var it = item(l), ex = (l.addOns || []).map(function (a) { return addOnById(a).name; }); if (l.sweet) ex.push(l.sweet);
      return "\u2022 " + l.qty + " x " + it.name + (ex.length ? " (" + ex.join(", ") + ")" : "") + " = " + rupee(unit(l) * l.qty); });
    var f = fees();
    var msg = "Hello " + D.config.name + ", I would like to place a " + (form.fulfilment === "PICKUP" ? "pickup" : "delivery") + " order.\n\n" + lines.join("\n") + "\n\nTotal: " + rupee(f.total) +
      "\n\nName: " + form.name.trim() + "\nMobile: " + phone + "\n" + (form.fulfilment === "PICKUP" ? "Pickup: " : "Delivery: ") + slotLabel() +
      (form.fulfilment === "DELIVERY" ? "\nAddress: " + [form.line1, form.area, form.landmark, form.pincode].filter(Boolean).join(", ") : "") +
      "\nPayment: " + (form.pay === "UPI" ? "UPI" : cashLabel()) + (form.instructions ? "\nNotes: " + form.instructions : "");
    window.open("https://wa.me/" + D.config.whatsapp + "?text=" + encodeURIComponent(msg), "_blank", "noopener");
    cart = []; save(); view = "cart"; render(); toast("Order opened in WhatsApp");
  }

  /* ---------- landing page live prices ---------- */
  D.ready.then(function () {
    paintStatus();
    $$("[data-from]").forEach(function (el) { var c = M.categories.filter(function (x) { return x.id === el.dataset.from; })[0]; if (c && c.items.length) el.textContent = "From " + rupee(c.from); });
    $$("[data-price-of]").forEach(function (el) { var it = M.bySlug[el.dataset.priceOf]; if (it) el.textContent = rupee(it.price); });
    $$("[data-add]").forEach(function (b) { var it = M.items[b.dataset.add] || M.bySlug[b.dataset.add]; if (it && !it.orderable) { b.disabled = true; b.innerHTML = "Unavailable"; } });
    render();
  });
  render();

  D.ui = { rupee: rupee, esc: esc, rpc: rpc, live: function () { return M.live; }, api: API, reload: loadMenu, render: render };
})();
