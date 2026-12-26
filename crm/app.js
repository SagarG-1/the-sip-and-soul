/* thé Sip & Soul · Kitchen CRM v2 (demo data mode). Vanilla JS, no build step. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var inr = function (n) { return "₹" + Math.round(n || 0).toLocaleString("en-IN"); };
  var MIN = 60000, KEY = "sipsoul_crm_v2";
  var now = function () { return Date.now(); };
  var view = $("#view"), drawerWrap = $("#drawer-wrap"), drawer = $("#drawer"), modalWrap = $("#modal-wrap"), modal = $("#modal");

  /* ---------- seed data: only items from the thé Sip & Soul menu ---------- */
  function seed() {
    var t = now();
    var menu = [
      { id: "m1", name: "Filter Coffee Boba Tea", cat: "Local flavour", price: 219, prep: 6, stock: "in", live: true, bev: true },
      { id: "m2", name: "Kokum Mint Cooler Tea", cat: "Local flavour", price: 159, prep: 4, stock: "in", live: true, bev: true },
      { id: "m3", name: "Jamun Ginger Iced Tea", cat: "Local flavour", price: 169, prep: 4, stock: "low", live: true, bev: true },
      { id: "m4", name: "Strawberry Matcha Latte", cat: "Ceremonial matcha", price: 259, prep: 5, stock: "in", live: true, bev: true },
      { id: "m5", name: "Rose Pistachio Matcha", cat: "Ceremonial matcha", price: 269, prep: 5, stock: "in", live: true, bev: true },
      { id: "m6", name: "Biscoff Boba Tea", cat: "Boba tea", price: 249, prep: 6, stock: "in", live: true, bev: true, confirm: true },
      { id: "m7", name: "Butterfly Pea Boba Tea", cat: "Boba tea", price: 229, prep: 6, stock: "in", live: true, bev: true, confirm: true },
      { id: "m8", name: "Thai Milk Boba Tea", cat: "Boba tea", price: 229, prep: 6, stock: "in", live: true, bev: true, confirm: true },
      { id: "m9", name: "Ube Boba Tea", cat: "Boba tea", price: 249, prep: 6, stock: "out", live: false, bev: true, confirm: true },
      { id: "m10", name: "Creamy Pesto Paneer Sandwich", cat: "Pairs with any drink", price: 249, prep: 8, stock: "in", live: true, bev: false },
      { id: "m11", name: "Rainbow Veggies Sandwich", cat: "Pairs with any drink", price: 219, prep: 8, stock: "in", live: true, bev: false, confirm: true },
      { id: "m12", name: "Avocado Toast", cat: "Pairs with any drink", price: 239, prep: 7, stock: "low", live: true, bev: false, confirm: true },
      { id: "m13", name: "Pesto Cheese Toast", cat: "Pairs with any drink", price: 199, prep: 7, stock: "in", live: true, bev: false, confirm: true }
    ];
    var C = function (id, name, phone, addr, stamps, orders, spend, diet, days) {
      return { id: id, name: name, phone: phone, optin: true, addr: addr, stamps: stamps, orders: orders, spend: spend, diet: diet || [], last: t - (days || 0) * 864e5, log: [] };
    };
    var customers = [
      C("c1", "Kamesh", "9876501234", ["Flat 302, Sai Residency, Seethamadhara, Visakhapatnam"], 6, 16, 6420, ["Sugar-free"], 0),
      C("c2", "Upendra", "9849012345", ["Plot 12, MVP Colony, Visakhapatnam"], 2, 1, 329, [], 0),
      C("c3", "Sagar", "9701234567", ["Door 8-14, Dwaraka Nagar, Visakhapatnam"], 2, 2, 777, ["Eggless"], 0),
      C("c4", "Priya", "9988776655", ["Siripuram, Visakhapatnam"], 7, 7, 1890, [], 1),
      C("c5", "Ravi", "9123456780", ["Akkayyapalem, Visakhapatnam"], 5, 6, 1544, ["Less sweet"], 2),
      C("c6", "Lakshmi", "9000012345", ["Seethamadhara, Visakhapatnam"], 3, 3, 712, [], 34),
      C("c7", "Arjun", "9555512345", ["MVP Colony, Visakhapatnam"], 4, 4, 1036, [], 6),
      C("c8", "Meghana", "9666612345", ["Dwaraka Nagar, Visakhapatnam"], 2, 1, 259, ["Sugar-free"], 41)
    ];
    var O = function (n, cid, src, ful, items, note, status, mins, pay, paid) {
      return { id: oid(n), cid: cid, src: src, ful: ful, items: items, note: note || "", status: status, created: t - mins * MIN, stageAt: t - Math.min(mins, 3) * MIN, pay: pay, paid: !!paid, rider: "", redeem: false, msgs: [] };
    };
    var orders = [
      O(14, "c2", "wa", "delivery", [{ m: "m4", q: 1 }, { m: "m10", q: 1 }], "Less sweet", "new", 3, "cash"),
      O(13, "c7", "web", "pickup", [{ m: "m6", q: 2 }], "", "new", 11, "upi", true),
      O(12, "c1", "phone", "delivery", [{ m: "m1", q: 1 }, { m: "m13", q: 1 }], "Sugar-free", "preparing", 16, "cash"),
      O(11, "c5", "web", "delivery", [{ m: "m5", q: 1 }, { m: "m2", q: 1 }], "", "preparing", 7, "upi", true),
      O(10, "c3", "wa", "pickup", [{ m: "m11", q: 1 }, { m: "m3", q: 1 }], "Eggless", "ready", 14, "cash"),
      O(9, "c4", "web", "delivery", [{ m: "m7", q: 1 }, { m: "m8", q: 1 }], "", "out", 24, "upi", true),
      O(8, "c1", "web", "delivery", [{ m: "m6", q: 1 }], "", "done", 95, "upi", true),
      O(7, "c1", "phone", "pickup", [{ m: "m1", q: 1 }], "", "done", 120, "cash"),
      O(6, "c3", "wa", "delivery", [{ m: "m10", q: 2 }, { m: "m4", q: 1 }], "", "cancelled", 150, "cash")
    ];
    orders.forEach(function (o) { o.total = calc(o, menu).total; });
    customers.forEach(function (c) { c.log.push({ t: c.last, k: "stamp", text: "+" + c.stamps + " stamps on card" }); });
    customers[0].log.push({ t: t - 90 * MIN, k: "fb", text: "Feedback 😍 for " + oid(8) });
    customers[4].log.push({ t: t - 2 * 864e5, k: "fb", text: "Feedback 😐 for an earlier order" });
    var hist = [], base = [1180, 940, 1620, 1310, 2050, 1720];
    for (var i = 6; i >= 1; i--) hist.push({ d: t - i * 864e5, rev: base[6 - i], n: Math.round(base[6 - i] / 230) });
    return {
      v: 1, seq: 14, menu: menu, customers: customers, orders: orders, hist: hist, msgs: [],
      riders: ["Rider 1", "Rider 2"],
      rules: { rcv: true, prep: true, out: true, del: true, fb: true, sla: true, welcome: true, perOrder: true, reward: true, silver: true, gold: true, nudge: true, winback: true },
      settings: { name: "thé Sip & Soul", addr: "Seethamadhara, Visakhapatnam", hours: "10 AM – 9 PM", phone: "", email: "hello@thesipandsoul.com", fee: 0, slaWarn: 10, slaLate: 15, slaApology: 20 }
    };
  }
  function oid(n) { var d = new Date(); return "SS-" + String(d.getFullYear()).slice(2) + ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2) + "-" + ("000" + n).slice(-4); }
  function load() { try { var s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 ? s : null; } catch (e) { return null; } }
  var S = load() || seed();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  save();

  /* ---------- helpers ---------- */
  var dish = function (id) { return S.menu.filter(function (m) { return m.id === id; })[0] || { name: "Item", price: 0, bev: false }; };
  var cust = function (id) { return S.customers.filter(function (c) { return c.id === id; })[0]; };
  var ord = function (id) { return S.orders.filter(function (o) { return o.id === id; })[0]; };
  function calc(o, menu) {
    var m = menu || S.menu, find = function (id) { return m.filter(function (x) { return x.id === id; })[0] || { price: 0 }; };
    var sub = o.items.reduce(function (a, i) { return a + find(i.m).price * i.q; }, 0);
    var disc = 0;
    if (o.redeem) { o.items.forEach(function (i) { var d = find(i.m); if (d.bev && d.price > disc) disc = d.price; }); }
    var fee = o.ful === "delivery" ? (S && S.settings ? +S.settings.fee || 0 : 0) : 0;
    return { sub: sub, disc: disc, fee: fee, total: Math.max(0, sub - disc + fee) };
  }
  function tier(c) { return c.orders >= 15 ? "gold" : c.orders >= 5 ? "silver" : "new"; }
  function tierHtml(c) { var t = tier(c); return '<span class="tier ' + t + '">' + (t === "gold" ? "⭐ Gold" : t === "silver" ? "🥈 Silver" : "New") + "</span>"; }
  function stampsHtml(n, lg) { var s = '<span class="stamps' + (lg ? " lg" : "") + '" aria-label="' + n + ' of 7 stamps">'; for (var i = 1; i <= 7; i++) s += '<i class="' + (i <= n ? (i === 7 ? "gift" : "on") : "") + '"></i>'; return s + "</span>"; }
  var SRC = { web: "🌐 Web", wa: "💬 WA", phone: "📞 Call" };
  var ST = { new: "New", preparing: "Preparing", ready: "Ready / Packed", out: "Out for delivery", done: "Completed", cancelled: "Cancelled" };
  function stChip(o) {
    var map = { new: "warn", preparing: "warn", ready: "", out: "", done: "ok", cancelled: "bad" };
    var label = o.status === "done" ? (o.ful === "pickup" ? "Picked up" : "Delivered") : ST[o.status];
    return '<span class="chip ' + map[o.status] + '">' + label + "</span>";
  }
  function payChip(o) { return o.paid ? '<span class="chip ok">Paid · ' + (o.pay === "upi" ? "UPI" : "Cash") + "</span>" : '<span class="chip warn">Unpaid · ' + (o.pay === "upi" ? "UPI" : "Cash") + "</span>"; }
  function ago(ts) { var m = Math.floor((now() - ts) / MIN); if (m < 1) return "just now"; if (m < 60) return m + " min ago"; var h = Math.floor(m / 60); if (h < 24) return h + " h ago"; return Math.floor(h / 24) + " d ago"; }
  function clock(ts) { return new Date(ts).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }); }
  function dt(ts) { return new Date(ts).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); }
  function slaClass(ms) { var m = ms / MIN; return m < S.settings.slaWarn ? "g" : m <= S.settings.slaLate ? "t" : "r"; }
  function slaText(ms) { var s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
  function itemsText(o) { return o.items.map(function (i) { return i.q + "× " + dish(i.m).name; }).join(", "); }
  function waLink(phone, text) { return "https://wa.me/91" + String(phone).replace(/\D/g, "").slice(-10) + "?text=" + encodeURIComponent(text); }
  function toast(msg, bad) {
    var el = document.createElement("div"); el.className = "toast" + (bad ? " bad" : ""); el.innerHTML = "<span>" + (bad ? "⚠️" : "✅") + "</span><div>" + msg + "</div>";
    $("#toasts").appendChild(el); setTimeout(function () { el.remove(); }, 4200);
  }

  /* ---------- automations: queue WhatsApp messages ---------- */
  function queue(c, kind, text, o) {
    var m = { id: "w" + now() + Math.random().toString(36).slice(2, 6), cid: c.id, to: c.name, phone: c.phone, kind: kind, text: text, at: now(), status: "queued", order: o ? o.id : "" };
    S.msgs.unshift(m); if (o) o.msgs.push(m.id); return m;
  }
  function statusMsg(o, st) {
    var c = cust(o.cid); if (!c) return null;
    var track = (window.CRM_CONFIG && CRM_CONFIG.websiteUrl ? CRM_CONFIG.websiteUrl : "") + "/track.html?o=" + o.id;
    var r = S.rules, txt = null, k = null;
    if (st === "new" && r.rcv) { k = "Order received"; txt = "Hi " + c.name + ", we've received your order " + o.id + " (" + inr(o.total) + "). Track it here: " + track; }
    if (st === "preparing" && r.prep) { k = "Preparing"; txt = "Hi " + c.name + ", your order " + o.id + " is being prepared now. ☕"; }
    if (st === "ready" && o.ful === "pickup" && r.out) { k = "Ready for pickup"; txt = "Hi " + c.name + ", your order " + o.id + " is ready for pickup at thé Sip & Soul, Seethamadhara."; }
    if (st === "out" && r.out) { k = "Out for delivery"; txt = "Hi " + c.name + ", your order " + o.id + " is out for delivery" + (o.rider ? " with " + o.rider : "") + ". Track: " + track; }
    if (st === "done" && r.del) { k = o.ful === "pickup" ? "Picked up" : "Delivered"; txt = "Hi " + c.name + ", thank you for your order " + o.id + "! You now have " + Math.min(7, c.stamps + (r.perOrder ? 1 : 0)) + "/7 stamps." + (r.fb ? " We'll ask for quick feedback in 30 minutes." : ""); }
    return txt ? queue(c, k, txt, o) : null;
  }
  function completeOrder(o) {
    var c = cust(o.cid); if (!c) return;
    c.orders += 1; c.spend += o.total; c.last = now();
    if (S.rules.perOrder) { c.stamps = Math.min(7, c.stamps + 1); c.log.push({ t: now(), k: "stamp", text: "+1 stamp for " + o.id }); }
    if (S.rules.silver && c.orders === 5) { queue(c, "Tier upgrade", "Hi " + c.name + ", you're now a 🥈 Silver member at thé Sip & Soul. Thank you for 5 orders!"); c.log.push({ t: now(), k: "tier", text: "Upgraded to Silver" }); }
    if (S.rules.gold && c.orders === 15) { queue(c, "Tier upgrade", "Hi " + c.name + ", you're now a ⭐ Gold member at thé Sip & Soul. Thank you for 15 orders!"); c.log.push({ t: now(), k: "tier", text: "Upgraded to Gold" }); }
    if (S.rules.nudge && c.stamps === 6) queue(c, "Almost there", "Hi " + c.name + ", just 1 more stamp to a free drink at thé Sip & Soul! ☕");
    if (c.stamps >= 7 && S.rules.reward && !c.rewardSent) { rewardMsg(c); }
  }
  function rewardMsg(c) {
    c.rewardSent = true;
    queue(c, "Loyalty reward", "Dear " + c.name + ", you've filled all 7 stamps on your thé Sip & Soul card! ☕✨ Every cup you've shared with us has helped our little kitchen grow. Your next beverage is on us — any drink you love, no hidden charges. Thank you for being part of our story. 💚 — Team thé Sip & Soul");
    c.log.push({ t: now(), k: "reward", text: "Free drink unlocked · reward message queued" });
    toast("🎉 " + esc(c.name) + " filled 7 stamps — reward message queued.");
  }
  function advance(o, to) {
    o.status = to; o.stageAt = now();
    var m = statusMsg(o, to);
    if (to === "done") completeOrder(o);
    save();
    var c = cust(o.cid);
    toast(esc(o.id) + " → <b>" + (to === "done" ? (o.ful === "pickup" ? "Picked up" : "Delivered") : ST[to]) + "</b>" + (m ? ". WhatsApp update queued for " + esc(c.name) + "." : "."));
    render();
  }
  function slaCheck() {
    if (!S.rules.sla) return;
    S.orders.forEach(function (o) {
      if (o.status === "preparing" && !o.apology && now() - o.created > S.settings.slaApology * MIN) {
        var c = cust(o.cid); if (!c) return;
        o.apology = true; c.stamps = Math.min(7, c.stamps + 1);
        c.log.push({ t: now(), k: "stamp", text: "+1 apology stamp (delay on " + o.id + ")" });
        queue(c, "Delay apology", "Hi " + c.name + ", sorry your order " + o.id + " is taking longer than usual. We've added 1 bonus stamp to your card as an apology. 💚", o);
        if (c.stamps >= 7 && S.rules.reward && !c.rewardSent) rewardMsg(c);
        save(); toast("⏱ " + esc(o.id) + " passed " + S.settings.slaApology + " min — apology stamp added for " + esc(c.name) + ".", true);
      }
    });
  }

  /* ---------- routing ---------- */
  var L = { q: "", src: "all", delayed: false, mode: "board" }, MF = { cat: "All", q: "" }, CF = { q: "", tier: "all" }, IF = { q: "" }, AR = "today";
  function route() {
    var h = location.hash.replace(/^#\/?/, "") || "live", parts = h.split("?"), path = parts[0].split("/");
    return { page: path[0] || "live", sub: path[1] || "", q: new URLSearchParams(parts[1] || "") };
  }
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
  function base() { var r = route(); return "#/" + r.page + (r.sub ? "/" + r.sub : ""); }
  function render() {
    var r = route();
    document.querySelectorAll(".tabs a").forEach(function (a) { a.classList.toggle("on", a.dataset.page === r.page); if (a.dataset.page === r.page) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    var fn = { live: vLive, menu: vMenu, customers: vCustomers, automations: vAuto, analytics: vAnalytics }[r.page] || vLive;
    var y = window.scrollY; view.innerHTML = fn(r); window.scrollTo(0, y);
    var o = r.q.get("o"), c = r.q.get("c"), n = r.q.get("new");
    if (o && ord(o)) openDrawer(dOrder(ord(o)), false);
    else if (c && cust(c)) openDrawer(dCustomer(cust(c)), false);
    else if (n) { if (!drawer.dataset.quick) { Q = freshQ(); openDrawer(dQuick(), true); drawer.dataset.quick = "1"; qRender(); } }
    else closeDrawerUI();
    tick();
  }
  function openDrawer(html, wide) { drawer.className = "drawer" + (wide ? " wide" : ""); if (!wide) delete drawer.dataset.quick; drawer.innerHTML = html; if (drawerWrap.hidden) { drawerWrap.hidden = false; setTimeout(function () { var f = drawer.querySelector(".icon-x"); if (f) f.focus(); }, 30); } document.body.style.overflow = "hidden"; }
  function closeDrawerUI() { drawerWrap.hidden = true; drawer.innerHTML = ""; delete drawer.dataset.quick; document.body.style.overflow = ""; }
  function closeDrawer() { if (route().q.toString()) history.back(); else closeDrawerUI(); }
  function openModal(html, wide) { modal.className = "modal" + (wide ? " wide" : ""); modal.innerHTML = html; modalWrap.hidden = false; var f = modal.querySelector("input,select,button"); if (f) f.focus(); }
  function closeModal() { modalWrap.hidden = true; modal.innerHTML = ""; }

  /* ---------- LIVE ORDERS ---------- */
  function filtered() {
    var q = L.q.trim().toLowerCase();
    return S.orders.filter(function (o) {
      var c = cust(o.cid) || {};
      if (L.src !== "all" && o.src !== L.src) return false;
      if (L.delayed && !(["new", "preparing", "ready", "out"].indexOf(o.status) > -1 && (now() - o.created) / MIN > S.settings.slaWarn)) return false;
      if (q && (o.id.toLowerCase().indexOf(q) < 0 && String(c.phone || "").indexOf(q.replace(/\D/g, "") || "~") < 0 && String(c.name || "").toLowerCase().indexOf(q) < 0)) return false;
      return true;
    });
  }
  function vLive() {
    var list = filtered(), act = S.orders.filter(function (o) { return ["new", "preparing", "ready", "out"].indexOf(o.status) > -1; });
    var late = act.filter(function (o) { return (now() - o.created) / MIN > S.settings.slaLate; }).length;
    var unpaid = S.orders.filter(function (o) { return o.status === "done" && !o.paid; }).length;
    var today = S.orders.filter(function (o) { return o.status !== "cancelled" && new Date(o.created).toDateString() === new Date().toDateString(); });
    var h = '<div class="phead"><div><h1>Live Orders</h1><p class="muted">Kitchen display & dispatch · open ' + esc(S.settings.hours) + '</p></div><div class="seg" role="tablist"><button type="button" role="tab" data-act="mode" data-v="board" class="' + (L.mode === "board" ? "on" : "") + '" aria-selected="' + (L.mode === "board") + '">Kitchen board</button><button type="button" role="tab" data-act="mode" data-v="history" class="' + (L.mode === "history" ? "on" : "") + '" aria-selected="' + (L.mode === "history") + '">History & payments</button></div></div>';
    h += '<div class="kpis"><div class="kpi hl"><small>Active now</small><b>' + act.length + '</b><i>' + late + ' over ' + S.settings.slaLate + ' min</i></div><div class="kpi"><small>Orders today</small><b>' + today.length + '</b><i>' + inr(today.reduce(function (a, o) { return a + o.total; }, 0)) + ' revenue</i></div><div class="kpi' + (unpaid ? " hl" : "") + '"><small>Completed, unpaid</small><b>' + unpaid + '</b><i>Mark paid in History</i></div><div class="kpi"><small>Free drinks ready</small><b>' + S.customers.filter(function (c) { return c.stamps >= 7; }).length + '</b><i>Redeem at next order</i></div></div>';
    h += '<div class="bar"><label class="search"><input type="search" id="l-q" placeholder="Search order #, name or phone" value="' + esc(L.q) + '" aria-label="Search orders"></label><div class="pills" role="group" aria-label="Source">' +
      [["all", "All"], ["web", "🌐 Website/App"], ["wa", "💬 WhatsApp"], ["phone", "📞 Phone"]].map(function (p) { return '<button type="button" class="pill ' + (L.src === p[0] ? "on" : "") + '" data-act="src" data-v="' + p[0] + '" aria-pressed="' + (L.src === p[0]) + '">' + p[1] + "</button>"; }).join("") +
      '</div><label class="toggle"><span class="switch"><input type="checkbox" data-act="delayed" ' + (L.delayed ? "checked" : "") + '><span></span></span>Delayed orders only</label></div><div id="l-body">' + liveBody(list) + "</div>";
    return h;
  }
  function liveBody(list) {
    if (L.mode === "history") return historyTable(list);
    var cols = [["new", "NEW / RECEIVED"], ["preparing", "PREPARING"], ["ready", "READY / PACKED"], ["out", "OUT FOR DELIVERY"]];
    return '<div class="board">' + cols.map(function (c) {
      var os = list.filter(function (o) { return o.status === c[0]; }).sort(function (a, b) { return a.created - b.created; });
      return '<section class="col" aria-label="' + c[1] + '"><header><h2>' + c[1] + "</h2><b>" + os.length + "</b></header>" + (os.length ? os.map(oCard).join("") : '<div class="col-empty">No orders here</div>') + "</section>";
    }).join("") + "</div>";
  }
  function nextBtn(o) { return { new: ["tang", "Accept & Prep", "preparing"], preparing: ["forest", "Mark Packed", "ready"], ready: o.ful === "pickup" ? ["okb", "Mark Picked Up", "done"] : ["forest", "Assign Rider", "rider"], out: ["okb", "Mark Delivered", "done"] }[o.status]; }
  function oCard(o) {
    var c = cust(o.cid) || { name: "Guest" }, el = now() - o.created, cls = slaClass(el), btn = nextBtn(o);
    return '<article class="ocard' + (cls === "r" ? " late" : "") + '"><div class="oc-h"><button type="button" class="oid" data-act="open-order" data-id="' + o.id + '" aria-label="Open order ' + o.id + '">#' + o.id.slice(-4) + '</button><span class="src">' + SRC[o.src] + '</span><span class="sla ' + cls + '" data-since="' + o.created + '" title="Time since order placed">' + slaText(el) + '</span></div>' +
      '<div class="oc-c"><button type="button" class="linkish" data-act="open-cust" data-id="' + o.cid + '">' + esc(c.name) + "</button>" + (c.orders != null ? tierHtml(c) : "") + '<span class="chip outline">' + (o.ful === "pickup" ? "🛍 Pickup" : "🛵 Delivery") + "</span>" + (o.redeem ? '<span class="chip warn">🎁 Free drink</span>' : "") + "</div>" +
      '<ul class="oc-items">' + o.items.map(function (i) { return '<li><span class="q">' + i.q + "×</span><span>" + esc(dish(i.m).name) + "</span></li>"; }).join("") + "</ul>" +
      (o.note ? '<div class="knote">📝 ' + esc(o.note) + "</div>" : "") +
      '<div class="row sm muted"><span class="mono">' + inr(o.total) + "</span>·<span>" + (o.paid ? "Paid" : "Unpaid") + " " + (o.pay === "upi" ? "UPI" : "Cash") + "</span>" + (o.rider ? "·<span>" + esc(o.rider) + "</span>" : "") + "</div>" +
      '<div class="oc-f"><button type="button" class="btn ' + btn[0] + '" data-act="adv" data-id="' + o.id + '" data-to="' + btn[2] + '">' + btn[1] + "</button></div></article>";
  }
  function historyTable(list) {
    list = list.slice().sort(function (a, b) { return b.created - a.created; });
    if (!list.length) return '<div class="empty">No orders match these filters.</div>';
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th>Payment</th><th></th></tr></thead><tbody>' +
      list.map(function (o) { var c = cust(o.cid) || {}; return '<tr><td><button type="button" class="linkish mono" data-act="open-order" data-id="' + o.id + '">' + o.id + '</button><div class="sm muted">' + dt(o.created) + " · " + SRC[o.src] + '</div></td><td><button type="button" class="linkish" data-act="open-cust" data-id="' + o.cid + '">' + esc(c.name) + '</button><div class="sm muted mono">' + esc(c.phone) + '</div></td><td class="sm">' + esc(itemsText(o)) + '</td><td class="mono">' + inr(o.total) + "</td><td>" + stChip(o) + "</td><td>" + payChip(o) + '</td><td><div class="row">' + (!o.paid && o.status !== "cancelled" ? '<button type="button" class="btn forest xs" data-act="paid" data-id="' + o.id + '">Mark paid</button>' : "") + (o.status !== "cancelled" ? '<button type="button" class="btn ghost xs" data-act="invoice" data-id="' + o.id + '">Invoice</button>' : "") + "</div></td></tr>"; }).join("") + "</tbody></table></div>";
  }

  /* ---------- ORDER DRAWER ---------- */
  function dOrder(o) {
    var c = cust(o.cid) || { name: "Guest", phone: "" }, k = calc(o), steps = o.ful === "pickup" ? ["new", "preparing", "ready", "done"] : ["new", "preparing", "ready", "out", "done"];
    var idx = steps.indexOf(o.status), names = { new: "New", preparing: "Preparing", ready: o.ful === "pickup" ? "Ready" : "Packed", out: "Out", done: o.ful === "pickup" ? "Picked up" : "Delivered" };
    var nxt = nextBtn(o), msgs = S.msgs.filter(function (m) { return m.order === o.id; });
    var waText = "Hi " + c.name + ", update on your thé Sip & Soul order " + o.id + ": " + (o.status === "done" ? "completed" : ST[o.status]) + ".";
    return '<div class="dr-h"><button type="button" class="icon-x" data-act="close-drawer" aria-label="Back">←</button><h2 class="mono">' + o.id + "</h2>" + stChip(o) + "</div>" +
      '<div class="dr-b"><div class="row sm muted"><span class="src">' + SRC[o.src] + "</span><span>" + (o.ful === "pickup" ? "🛍 Pickup" : "🛵 Delivery") + "</span><span>· Placed " + clock(o.created) + " (" + ago(o.created) + ")</span>" + (["new", "preparing", "ready", "out"].indexOf(o.status) > -1 ? '<span class="sla ' + slaClass(now() - o.created) + '" data-since="' + o.created + '">' + slaText(now() - o.created) + "</span>" : "") + "</div>" +
      (o.status === "cancelled" ? '<div class="chip bad">This order was cancelled</div>' : '<div class="steps" style="grid-template-columns:repeat(' + steps.length + ',minmax(0,1fr))">' + steps.map(function (s, i) { return '<span class="' + (i < idx ? "done" : i === idx ? "now" : "") + '">' + (i < idx ? "✓ " : "") + names[s] + "</span>"; }).join("") + "</div>") +
      '<section class="sec"><h3>Customer</h3><div class="row"><button type="button" class="linkish" data-act="open-cust" data-id="' + o.cid + '">' + esc(c.name) + "</button>" + (c.orders != null ? tierHtml(c) : "") + '<span class="sp"></span>' + (c.stamps != null ? stampsHtml(c.stamps) : "") + '</div><dl class="kv"><dt>Phone</dt><dd class="mono">+91 ' + esc(c.phone) + "</dd>" + (o.ful === "delivery" ? "<dt>Address</dt><dd>" + esc((c.addr || [])[o.addrIdx || 0] || "—") + "</dd>" : "<dt>Pickup</dt><dd>" + esc(S.settings.addr) + "</dd>") + (o.rider ? "<dt>Rider</dt><dd>" + esc(o.rider) + "</dd>" : "") + "</dl></section>" +
      '<section class="sec"><h3>Items</h3><ul class="lines">' + o.items.map(function (i) { var d = dish(i.m); return '<li><span class="q">' + i.q + "×</span><span>" + esc(d.name) + '</span><span class="mono">' + inr(d.price * i.q) + "</span></li>"; }).join("") + "</ul>" + (o.note ? '<div class="knote">📝 ' + esc(o.note) + "</div>" : "") +
      '<div class="tot"><div><span class="muted">Subtotal</span><span class="mono">' + inr(k.sub) + "</span></div>" + (k.disc ? '<div><span class="muted">Free drink reward</span><span class="mono">−' + inr(k.disc) + "</span></div>" : "") + (o.ful === "delivery" ? '<div><span class="muted">Delivery</span><span class="mono">' + (k.fee ? inr(k.fee) : "Free") + "</span></div>" : "") + '<div class="big"><span>Total</span><span class="mono">' + inr(o.total) + "</span></div></div></section>" +
      '<section class="sec"><h3>Payment</h3><div class="row">' + payChip(o) + '<span class="sp"></span>' + (!o.paid && o.status !== "cancelled" ? '<button type="button" class="btn forest sm" data-act="paid" data-id="' + o.id + '">Mark paid</button>' : "") + "</div></section>" +
      '<section class="sec"><h3>WhatsApp updates</h3>' + (msgs.length ? '<ul class="log">' + msgs.map(function (m) { return '<li class="t"><span class="sm mono">' + clock(m.at) + "</span><span><b>" + esc(m.kind) + '</b><br><span class="sm muted">' + esc(m.text) + '</span></span><span class="chip warn">Queued</span></li>'; }).join("") + "</ul>" : '<p class="muted sm">No updates sent for this order yet.</p>') + "</section></div>" +
      '<div class="dr-f">' + (nxt ? '<button type="button" class="btn ' + nxt[0] + '" data-act="adv" data-id="' + o.id + '" data-to="' + nxt[2] + '">' + nxt[1] + "</button>" : "") + (o.status !== "cancelled" ? '<button type="button" class="btn ghost" data-act="invoice" data-id="' + o.id + '">Invoice</button>' : "") +
      '<a class="btn ghost" target="_blank" rel="noopener" href="' + waLink(c.phone, waText) + '">WhatsApp</a>' + (["new", "preparing", "ready"].indexOf(o.status) > -1 ? '<button type="button" class="btn ghost" style="color:var(--bad)" data-act="cancel" data-id="' + o.id + '">Cancel order</button>' : "") + "</div>";
  }

  /* ---------- CUSTOMER DRAWER ---------- */
  function favs(c) {
    var cnt = {}; S.orders.forEach(function (o) { if (o.cid === c.id && o.status !== "cancelled") o.items.forEach(function (i) { cnt[i.m] = (cnt[i.m] || 0) + i.q; }); });
    return Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).slice(0, 4).map(dish);
  }
  function dCustomer(c) {
    var aov = c.orders ? c.spend / c.orders : 0, ready = c.stamps >= 7, os = S.orders.filter(function (o) { return o.cid === c.id; });
    var ev = os.map(function (o) { return { t: o.created, k: o.status === "cancelled" ? "bad" : "ok", text: 'Order <button type="button" class="linkish mono" data-act="open-order" data-id="' + o.id + '">' + o.id + "</button> · " + inr(o.total) + " · " + (o.status === "done" ? (o.ful === "pickup" ? "Picked up" : "Delivered") : ST[o.status]) }; })
      .concat(c.log.map(function (l) { return { t: l.t, k: l.k === "fb" ? "" : "t", text: esc(l.text) }; })).sort(function (a, b) { return b.t - a.t; });
    return '<div class="dr-h"><button type="button" class="icon-x" data-act="close-drawer" aria-label="Back">←</button><h2>' + esc(c.name) + "</h2>" + tierHtml(c) + "</div>" +
      '<div class="dr-b"><div class="sec"><dl class="kv"><dt>Phone</dt><dd><span class="mono">+91 ' + esc(c.phone) + "</span> " + (c.optin ? '<span class="chip ok">WhatsApp opt-in</span>' : '<span class="chip outline">No WhatsApp opt-in</span>') + "</dd><dt>Address</dt><dd>" + esc(c.addr[0] || "—") + "</dd><dt>Last order</dt><dd>" + ago(c.last) + "</dd></dl></div>" +
      '<div class="strip"><div><small>Total orders</small><b>' + c.orders + '</b></div><div><small>Lifetime spend</small><b>' + inr(c.spend) + '</b></div><div><small>Avg order</small><b>' + inr(aov) + "</b></div></div>" +
      '<div class="wallet"><h3>Loyalty stamp card</h3><div class="row"><b class="n">' + c.stamps + "/7</b>" + stampsHtml(c.stamps, true) + "</div>" +
      (ready ? '<div class="alert">🎁 Free drink ready — any beverage, no hidden charges</div>' : '<div class="sm">' + (7 - c.stamps) + " more " + (7 - c.stamps === 1 ? "stamp" : "stamps") + " to a free drink · " + (tier(c) === "gold" ? "Gold member" : tier(c) === "silver" ? (15 - c.orders) + " orders to Gold" : (5 - c.orders) + " orders to Silver") + "</div>") +
      '<div class="row"><button type="button" class="btn ghost sm" data-act="apology" data-id="' + c.id + '">+ Issue apology stamp</button>' + (ready ? '<button type="button" class="btn tang sm" data-act="redeem" data-id="' + c.id + '">Redeem free drink</button><button type="button" class="btn ghost sm" data-act="send-reward" data-id="' + c.id + '">Send WhatsApp reward</button>' : '<button type="button" class="btn ghost sm" data-act="nudge" data-id="' + c.id + '">Send WhatsApp nudge</button>') + "</div></div>" +
      '<section class="sec"><h3>Preferences</h3><div class="sm muted">Favourite drinks & bites</div><div class="tags">' + (favs(c).map(function (d) { return '<span class="chip">' + esc(d.name) + "</span>"; }).join("") || '<span class="muted sm">No orders yet</span>') + '</div><div class="sm muted">Dietary notes</div><div class="tags">' + ["Eggless", "Sugar-free", "Less sweet"].map(function (n) { var on = c.diet.indexOf(n) > -1; return '<button type="button" class="pill' + (on ? " on" : "") + '" data-act="diet" data-id="' + c.id + '" data-v="' + n + '" aria-pressed="' + on + '">' + n + "</button>"; }).join("") + "</div></section>" +
      '<section class="sec"><h3>History</h3><ul class="log">' + ev.map(function (e) { return '<li class="' + e.k + '"><span class="sm mono">' + dt(e.t) + "</span><span>" + e.text + "</span><span></span></li>"; }).join("") + "</ul></section></div>" +
      '<div class="dr-f"><button type="button" class="btn tang" data-act="quick-for" data-id="' + c.id + '">+ New order for ' + esc(c.name) + '</button><a class="btn ghost" target="_blank" rel="noopener" href="' + waLink(c.phone, "Hi " + c.name + ", ") + '">WhatsApp</a></div>';
  }

  /* ---------- QUICK ORDER ---------- */
  var Q;
  function freshQ() { return { phone: "", cid: "", name: "", addrIdx: 0, newAddr: "", ful: "delivery", cart: [], note: "", redeem: false, src: "wa", pay: "cash", q: "" }; }
  function dQuick() {
    return '<div class="dr-h"><button type="button" class="icon-x" data-act="close-drawer" aria-label="Close">✕</button><h2>Quick Phone / WhatsApp order</h2></div><div class="dr-b">' +
      '<section class="sec"><h3>1 · Customer</h3><div class="fgrid"><label class="field"><span>Mobile number</span><input id="q-phone" inputmode="numeric" autocomplete="off" placeholder="+91 98765 01234" value="' + esc(Q.phone) + '"></label><div class="field"><span>Order source</span><div class="radios"><label><input type="radio" name="q-src" value="wa" ' + (Q.src === "wa" ? "checked" : "") + '><span>💬 WhatsApp</span></label><label><input type="radio" name="q-src" value="phone" ' + (Q.src === "phone" ? "checked" : "") + '><span>📞 Phone call</span></label></div></div></div><div id="q-cust"></div></section>' +
      '<section class="sec"><h3>2 · Menu & cart</h3><label class="search" style="max-width:none"><input id="q-search" type="search" placeholder="Search the menu" aria-label="Search menu" value="' + esc(Q.q) + '"></label><div id="q-tiles" class="tiles"></div><div id="q-cart"></div><label class="field"><span>Kitchen instructions</span><input id="q-note" placeholder="e.g. Less sweet, Sugar-free, Eggless" value="' + esc(Q.note) + '"></label></section>' +
      '<section class="sec"><h3>3 · Loyalty & payment</h3><div id="q-pay"></div></section><p class="err" id="q-err" role="alert"></p></div>' +
      '<div class="dr-f"><span class="sp"></span><button type="button" class="btn ghost" data-act="close-drawer">Cancel</button><button type="button" class="btn tang" data-act="q-create" id="q-create">Create Order & Send to Kitchen</button></div>';
  }
  function qCust() { return Q.cid ? cust(Q.cid) : null; }
  function fulRadios() { return '<div class="field"><span>Fulfilment</span><div class="radios"><label><input type="radio" name="q-ful" value="delivery" ' + (Q.ful === "delivery" ? "checked" : "") + '><span>🛵 Delivery</span></label><label><input type="radio" name="q-ful" value="pickup" ' + (Q.ful === "pickup" ? "checked" : "") + '><span>🛍 Pickup</span></label></div></div>'; }
  function qRender() {
    if (!drawer.dataset.quick) return;
    var c = qCust(), el = $("#q-cust");
    if (el) {
      if (c) {
        var last = S.orders.filter(function (o) { return o.cid === c.id && o.status !== "cancelled"; }).sort(function (a, b) { return b.created - a.created; })[0];
        el.innerHTML = '<div class="found"><b>' + esc(c.name) + "</b>" + tierHtml(c) + stampsHtml(c.stamps) + '<span class="sm muted">' + c.stamps + '/7 stamps</span><span class="sp"></span>' + (last ? '<button type="button" class="btn forest sm" data-act="q-reorder" data-id="' + last.id + '">⚡ Reorder last: ' + esc(itemsText(last)) + "</button>" : "") + "</div>" +
          '<div class="fgrid" style="margin-top:10px">' + fulRadios() +
          (Q.ful === "delivery" ? '<label class="field"><span>Saved address</span><select id="q-addr">' + c.addr.map(function (a, i) { return '<option value="' + i + '"' + (Q.addrIdx === i ? " selected" : "") + ">" + esc(a) + "</option>"; }).join("") + '<option value="new"' + (Q.addrIdx === "new" ? " selected" : "") + '>+ New address</option></select></label>' : "") + "</div>" +
          (Q.ful === "delivery" && (Q.addrIdx === "new" || !c.addr.length) ? '<label class="field" style="margin-top:8px"><span>New address</span><input id="q-newaddr" value="' + esc(Q.newAddr) + '" placeholder="House, street, area, Visakhapatnam"></label>' : "");
      } else {
        var digits = Q.phone.replace(/\D/g, "").slice(-10);
        el.innerHTML = digits.length === 10 ? '<div class="found"><span class="chip">New customer</span><span class="sm muted">Gets 2 welcome stamps with this first order</span></div><div class="fgrid" style="margin-top:10px"><label class="field"><span>Name</span><input id="q-name" value="' + esc(Q.name) + '" placeholder="Customer name"></label>' + fulRadios() + "</div>" + (Q.ful === "delivery" ? '<label class="field" style="margin-top:8px"><span>Delivery address</span><input id="q-newaddr" value="' + esc(Q.newAddr) + '" placeholder="House, street, area, Visakhapatnam"></label>' : "") : '<p class="sm muted">Type a 10-digit number to look up the customer.</p>';
      }
    }
    qTiles(); qCart(); qPay();
  }
  function qTiles() {
    var el = $("#q-tiles"); if (!el) return; var q = Q.q.trim().toLowerCase();
    el.innerHTML = S.menu.filter(function (m) { return !q || m.name.toLowerCase().indexOf(q) > -1 || m.cat.toLowerCase().indexOf(q) > -1; }).map(function (m) {
      var inC = Q.cart.filter(function (i) { return i.m === m.id; })[0], off = !m.live || m.stock === "out";
      return '<button type="button" class="tile" data-act="q-add" data-id="' + m.id + '"' + (off ? " disabled" : "") + "><b>" + esc(m.name) + "</b><span>" + inr(m.price) + (off ? " · Unavailable" : m.stock === "low" ? " · Low stock" : "") + "</span>" + (inC ? '<span class="in">' + inC.q + " in cart</span>" : "") + "</button>";
    }).join("") || '<p class="muted sm">No menu items match.</p>';
  }
  function qOrderObj() { return { items: Q.cart, redeem: Q.redeem, ful: Q.ful }; }
  function qCart() {
    var el = $("#q-cart"); if (!el) return;
    if (!Q.cart.length) { el.innerHTML = '<p class="muted sm">Cart is empty — tap a menu tile to add.</p>'; return; }
    var k = calc(qOrderObj());
    el.innerHTML = '<ul class="lines cart">' + Q.cart.map(function (i) { var d = dish(i.m); return "<li><span>" + esc(d.name) + '</span><span class="qty"><button type="button" data-act="q-dec" data-id="' + i.m + '" aria-label="Remove one ' + esc(d.name) + '">−</button><b class="mono">' + i.q + '</b><button type="button" data-act="q-add" data-id="' + i.m + '" aria-label="Add one ' + esc(d.name) + '">+</button></span><span class="mono">' + inr(d.price * i.q) + "</span></li>"; }).join("") + "</ul>" +
      '<div class="tot"><div><span class="muted">Subtotal</span><span class="mono">' + inr(k.sub) + "</span></div>" + (k.disc ? '<div><span class="muted">Free drink reward</span><span class="mono">−' + inr(k.disc) + "</span></div>" : "") + (Q.ful === "delivery" ? '<div><span class="muted">Delivery</span><span class="mono">' + (k.fee ? inr(k.fee) : "Free") + "</span></div>" : "") + '<div class="big"><span>Total</span><span class="mono">' + inr(k.total) + "</span></div></div>";
  }
  function qPay() {
    var el = $("#q-pay"); if (!el) return; var c = qCust(), can = c && c.stamps >= 7, hasBev = Q.cart.some(function (i) { return dish(i.m).bev; });
    if (!can) Q.redeem = false;
    el.innerHTML = '<label class="toggle"><span class="switch"><input type="checkbox" id="q-redeem" ' + (Q.redeem ? "checked" : "") + (can ? "" : " disabled") + "><span></span></span>Redeem free drink" + (c ? " (" + c.stamps + "/7 stamps)" : "") + "</label>" +
      (can && Q.redeem && !hasBev ? '<p class="sm" style="color:var(--tang-ink);font-weight:700">Add a beverage — the reward covers one drink.</p>' : !can ? '<p class="sm muted">Available when the customer has 7 stamps.</p>' : '<p class="sm muted">The highest-priced beverage in the cart becomes free.</p>') +
      '<div class="field"><span>Payment</span><div class="radios"><label><input type="radio" name="q-pay" value="cash" ' + (Q.pay === "cash" ? "checked" : "") + "><span>Cash on " + (Q.ful === "pickup" ? "pickup" : "delivery") + '</span></label><label><input type="radio" name="q-pay" value="upi" ' + (Q.pay === "upi" ? "checked" : "") + '><span>UPI / QR</span></label><label title="Needs WhatsApp Business API"><input type="radio" name="q-pay" value="link" disabled><span>Payment link via WhatsApp · soon</span></label></div></div>';
  }
  function qLookup() {
    var d = Q.phone.replace(/\D/g, "").slice(-10), c = d.length === 10 ? S.customers.filter(function (x) { return x.phone === d; })[0] : null;
    if ((c ? c.id : "") !== Q.cid) { Q.cid = c ? c.id : ""; Q.addrIdx = 0; Q.redeem = false; qRender(); }
    else if (!c && (d.length === 10) !== !!$("#q-name")) qRender();
  }
  function qCreate() {
    var err = $("#q-err"), d = Q.phone.replace(/\D/g, "").slice(-10), c = qCust();
    if (d.length !== 10) return (err.textContent = "Enter a valid 10-digit mobile number.");
    if (!c && !Q.name.trim()) return (err.textContent = "Enter the customer's name.");
    if (!Q.cart.length) return (err.textContent = "Add at least one item.");
    if (Q.ful === "delivery" && (!c || Q.addrIdx === "new" || !c.addr.length) && !Q.newAddr.trim()) return (err.textContent = "Enter the delivery address.");
    var first = false;
    if (!c) { c = { id: "c" + now(), name: Q.name.trim(), phone: d, optin: true, addr: Q.newAddr.trim() ? [Q.newAddr.trim()] : [], stamps: 0, orders: 0, spend: 0, diet: [], last: now(), log: [] }; S.customers.push(c); first = true; }
    var addrIdx = 0;
    if (!first && Q.ful === "delivery" && (Q.addrIdx === "new" || !c.addr.length) && Q.newAddr.trim()) { c.addr.push(Q.newAddr.trim()); addrIdx = c.addr.length - 1; } else if (Q.ful === "delivery") addrIdx = +Q.addrIdx || 0;
    S.seq += 1;
    var o = { id: oid(S.seq), cid: c.id, src: Q.src, ful: Q.ful, items: Q.cart.map(function (i) { return { m: i.m, q: i.q }; }), note: Q.note.trim(), status: "new", created: now(), stageAt: now(), pay: Q.pay, paid: false, rider: "", redeem: Q.redeem && Q.cart.some(function (i) { return dish(i.m).bev; }), msgs: [], addrIdx: addrIdx };
    o.total = calc(o).total; S.orders.push(o);
    if (o.redeem) { c.stamps = 0; c.rewardSent = false; c.log.push({ t: now(), k: "reward", text: "Free drink redeemed on " + o.id }); }
    if (first && S.rules.welcome) { c.stamps += 2; c.log.push({ t: now(), k: "stamp", text: "+2 welcome stamps" }); }
    statusMsg(o, "new"); save();
    toast("Order <b>" + o.id + "</b> sent to the kitchen. Confirmation queued for " + esc(c.name) + ".");
    delete drawer.dataset.quick; L.mode = "board"; location.hash = "#/live";
  }

  /* ---------- MENU & STOCK ---------- */
  function cats() { var s = []; S.menu.forEach(function (m) { if (s.indexOf(m.cat) < 0) s.push(m.cat); }); return s; }
  function vMenu() {
    var q = MF.q.trim().toLowerCase(), list = S.menu.filter(function (m) { return (MF.cat === "All" || m.cat === MF.cat) && (!q || m.name.toLowerCase().indexOf(q) > -1); });
    var stk = { in: 0, low: 0, out: 0 }; S.menu.forEach(function (m) { stk[m.stock]++; });
    return '<div class="phead"><div><h1>Menu & Stock Control</h1><p class="muted">Availability changes sync to the website menu when live data is connected.</p></div><button type="button" class="btn tang" data-act="add-dish">+ Add New Dish</button></div>' +
      '<div class="kpis"><div class="kpi"><small>Items</small><b>' + S.menu.length + '</b></div><div class="kpi"><small>In stock</small><b style="color:var(--ok)">' + stk.in + '</b></div><div class="kpi hl"><small>Low stock</small><b>' + stk.low + '</b></div><div class="kpi"><small>Out of stock</small><b style="color:var(--bad)">' + stk.out + "</b></div></div>" +
      '<div class="bar"><label class="search"><input type="search" id="m-q" placeholder="Search menu" aria-label="Search menu" value="' + esc(MF.q) + '"></label><div class="pills">' + ["All"].concat(cats()).map(function (c) { return '<button type="button" class="pill ' + (MF.cat === c ? "on" : "") + '" data-act="mcat" data-v="' + esc(c) + '" aria-pressed="' + (MF.cat === c) + '">' + esc(c) + "</button>"; }).join("") + "</div></div>" +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Item</th><th>Category</th><th>Price (₹)</th><th>Prep (mins)</th><th>Stock</th><th>Live on website</th></tr></thead><tbody>' +
      list.map(function (m) { return '<tr class="' + (m.live ? "" : "off") + '"><td><b>' + esc(m.name) + "</b>" + (m.confirm ? ' <span class="chip warn" title="Sample price — please confirm">price to confirm</span>' : "") + '</td><td><span class="chip">' + esc(m.cat) + '</span></td><td><input type="number" min="0" step="1" data-act="mprice" data-id="' + m.id + '" value="' + m.price + '" aria-label="Price of ' + esc(m.name) + '"></td><td><input type="number" min="1" max="60" data-act="mprep" data-id="' + m.id + '" value="' + m.prep + '" aria-label="Prep time of ' + esc(m.name) + '"></td><td><select data-act="mstock" data-id="' + m.id + '" aria-label="Stock of ' + esc(m.name) + '" style="color:' + (m.stock === "in" ? "var(--ok)" : m.stock === "low" ? "var(--tang-ink)" : "var(--bad)") + ';font-weight:700"><option value="in"' + (m.stock === "in" ? " selected" : "") + '>In stock</option><option value="low"' + (m.stock === "low" ? " selected" : "") + '>Low stock</option><option value="out"' + (m.stock === "out" ? " selected" : "") + '>Out of stock</option></select></td><td><label class="toggle"><span class="switch em"><input type="checkbox" data-act="mlive" data-id="' + m.id + '" ' + (m.live ? "checked" : "") + ' aria-label="' + esc(m.name) + ' live on website"><span></span></span><span class="sm">' + (m.live ? "Live" : "Hidden") + "</span></label></td></tr>"; }).join("") +
      "</tbody></table></div>" + (list.length ? "" : '<div class="empty">No items in this view.</div>');
  }

  /* ---------- CUSTOMERS & LOYALTY ---------- */
  function vCustomers() {
    var q = CF.q.trim().toLowerCase(), all = S.customers;
    var list = all.filter(function (c) { return (CF.tier === "all" || (CF.tier === "ready" ? c.stamps >= 7 : tier(c) === CF.tier)) && (!q || c.name.toLowerCase().indexOf(q) > -1 || c.phone.indexOf(q) > -1); }).sort(function (a, b) { return b.last - a.last; });
    var ready = all.filter(function (c) { return c.stamps >= 7; }), close = all.filter(function (c) { return c.stamps >= 5 && c.stamps < 7; });
    var lapsed = all.filter(function (c) { return now() - c.last > 30 * 864e5; });
    return '<div class="phead"><div><h1>Customers & Loyalty</h1><p class="muted">First order = 2 welcome stamps · +1 stamp per completed order · 7 stamps = a free drink of choice</p></div></div>' +
      '<div class="kpis"><div class="kpi"><small>Members</small><b>' + all.length + '</b></div><div class="kpi hl"><small>Free drink ready</small><b>' + ready.length + '</b></div><div class="kpi"><small>Close (5–6 stamps)</small><b>' + close.length + '</b></div><div class="kpi"><small>⭐ Gold · 🥈 Silver</small><b>' + all.filter(function (c) { return tier(c) === "gold"; }).length + " · " + all.filter(function (c) { return tier(c) === "silver"; }).length + '</b></div><div class="kpi"><small>No order in 30 days</small><b>' + lapsed.length + "</b></div></div>" +
      '<div class="grid g3" style="margin-bottom:14px"><div class="card"><div class="card-h"><h2>🎁 Ready to redeem</h2></div>' + (ready.map(function (c) { return '<div class="row" style="padding:6px 0"><button type="button" class="linkish" data-act="open-cust" data-id="' + c.id + '">' + esc(c.name) + "</button>" + stampsHtml(7) + '<span class="sp"></span><button type="button" class="btn tang xs" data-act="redeem" data-id="' + c.id + '">Redeem</button></div>'; }).join("") || '<p class="muted sm">No rewards waiting.</p>') + "</div>" +
      '<div class="card"><div class="card-h"><h2>Close to a reward</h2></div>' + (close.map(function (c) { return '<div class="row" style="padding:6px 0"><button type="button" class="linkish" data-act="open-cust" data-id="' + c.id + '">' + esc(c.name) + '</button><span class="sm muted">' + (7 - c.stamps) + ' to go</span><span class="sp"></span><button type="button" class="btn ghost xs" data-act="nudge" data-id="' + c.id + '">WhatsApp nudge</button></div>'; }).join("") || '<p class="muted sm">Nobody at 5–6 stamps.</p>') + "</div>" +
      '<div class="card"><div class="card-h"><h2>Win back</h2></div>' + (lapsed.map(function (c) { return '<div class="row" style="padding:6px 0"><button type="button" class="linkish" data-act="open-cust" data-id="' + c.id + '">' + esc(c.name) + '</button><span class="sm muted">' + ago(c.last) + '</span><span class="sp"></span><button type="button" class="btn ghost xs" data-act="winback" data-id="' + c.id + '">Send message</button></div>'; }).join("") || '<p class="muted sm">Everyone ordered in the last 30 days.</p>') + "</div></div>" +
      '<div class="bar"><label class="search"><input type="search" id="c-q" placeholder="Search name or phone" aria-label="Search customers" value="' + esc(CF.q) + '"></label><div class="pills">' + [["all", "All"], ["ready", "🎁 Reward ready"], ["gold", "⭐ Gold"], ["silver", "🥈 Silver"], ["new", "New"]].map(function (p) { return '<button type="button" class="pill ' + (CF.tier === p[0] ? "on" : "") + '" data-act="ctier" data-v="' + p[0] + '" aria-pressed="' + (CF.tier === p[0]) + '">' + p[1] + "</button>"; }).join("") + "</div></div>" +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Customer</th><th>Phone</th><th>Tier</th><th>Stamp card</th><th>Orders</th><th>Spend</th><th>Last order</th></tr></thead><tbody>' +
      list.map(function (c) { return '<tr><td><button type="button" class="linkish" data-act="open-cust" data-id="' + c.id + '">' + esc(c.name) + '</button></td><td class="mono">+91 ' + esc(c.phone) + "</td><td>" + tierHtml(c) + "</td><td>" + stampsHtml(c.stamps) + ' <span class="sm muted mono">' + c.stamps + '/7</span></td><td class="mono">' + c.orders + '</td><td class="mono">' + inr(c.spend) + '</td><td class="sm muted">' + ago(c.last) + "</td></tr>"; }).join("") + "</tbody></table></div>" + (list.length ? "" : '<div class="empty">No customers match.</div>');
  }

  /* ---------- AUTOMATIONS ---------- */
  function rulesDef() { return [
    ["Order status pings", [
      ["rcv", "Order received", "Order placed", "any channel", "WhatsApp confirmation + tracking link"],
      ["prep", "Preparing", "Status → Preparing", "", "WhatsApp “being prepared” update"],
      ["out", "Ready / Out for delivery", "Status → Ready (pickup) or Out for delivery", "", "WhatsApp update with tracking link"],
      ["del", "Delivered / Picked up", "Status → Completed", "", "WhatsApp thank-you with stamp count"],
      ["fb", "Feedback poll", "Completed + 30 min", "", "WhatsApp 😍 / 😐 / 😞 poll"]]],
    ["SLA delay protection", [
      ["sla", "Delay apology", "Preparing longer than " + S.settings.slaApology + " min", "once per order", "+1 apology stamp + WhatsApp apology"]]],
    ["Loyalty & retention", [
      ["welcome", "Welcome stamps", "First order", "new customer", "+2 stamps on the card"],
      ["perOrder", "Stamp per order", "Order completed", "not cancelled", "+1 stamp"],
      ["reward", "Free drink unlocked", "Card reaches 7 stamps", "", "Thank-you message: free drink of choice"],
      ["silver", "Silver upgrade", "5th completed order", "", "🥈 Silver message"],
      ["gold", "Gold upgrade", "15th completed order", "", "⭐ Gold message"],
      ["nudge", "Almost there reminder", "Card at 6 stamps", "", "WhatsApp “1 more stamp” nudge"],
      ["winback", "30-day win-back", "No order for 30 days", "", "WhatsApp “we miss you” message"]]]
  ]; }
  function vAuto() {
    var q = S.msgs.slice(0, 40);
    return '<div class="phead"><div><h1>Automations & Alerts</h1><p class="muted">Trigger → condition → WhatsApp or loyalty action</p></div></div>' +
      '<div class="card" style="margin-bottom:14px;border-left:4px solid var(--tang)"><div class="row"><b>WhatsApp Business API: not connected</b><span class="chip warn">Messages are queued</span></div><p class="sm muted" style="margin-top:4px">Until your number is connected through Meta (Coexistence via a partner), queued messages can be sent by hand with the Send button. Once connected, the same rules send automatically from your number.</p></div>' +
      '<div class="grid g-21"><div class="grid">' + rulesDef().map(function (g) { return '<div class="card"><div class="card-h"><h2>' + g[0] + '</h2></div><div class="grid" style="gap:8px">' + g[1].map(function (r) { var on = !!S.rules[r[0]]; return '<div class="rule' + (on ? "" : " off") + '"><div><b>' + r[1] + '</b><div class="flow"><span>⚡ ' + r[2] + "</span>" + (r[3] ? "<em>if</em><span>" + r[3] + "</span>" : "") + '<em>→</em><span class="a">' + r[4] + '</span></div></div><label class="switch" title="' + (on ? "On" : "Off") + '"><input type="checkbox" data-act="rule" data-v="' + r[0] + '" ' + (on ? "checked" : "") + ' aria-label="' + r[1] + '"><span></span></label></div>'; }).join("") + "</div></div>"; }).join("") + "</div>" +
      '<div class="card" style="align-self:start"><div class="card-h"><h2>Message queue</h2><span class="chip">' + S.msgs.length + "</span></div>" + (q.length ? '<ul class="log">' + q.map(function (m) { return '<li class="t"><span class="sm mono">' + clock(m.at) + "</span><span><b>" + esc(m.to) + "</b> · " + esc(m.kind) + '<br><span class="sm muted">' + esc(m.text.length > 110 ? m.text.slice(0, 110) + "…" : m.text) + '</span></span><a class="btn ghost xs" target="_blank" rel="noopener" href="' + waLink(m.phone, m.text) + '">Send</a></li>'; }).join("") + "</ul>" : '<p class="muted sm">No messages yet. Move an order on the kitchen board to create one.</p>') + "</div></div>";
  }

  /* ---------- ANALYTICS, INVOICES, SETTINGS ---------- */
  function vAnalytics(r) {
    var sub = r.sub || "overview";
    var head = '<div class="phead"><div><h1>Analytics & Settings</h1></div><div class="seg">' + [["overview", "Analytics"], ["invoices", "Invoices"], ["settings", "Settings"]].map(function (s) { return '<button type="button" data-act="nav" data-v="#/analytics/' + s[0] + '" class="' + (sub === s[0] ? "on" : "") + '">' + s[1] + "</button>"; }).join("") + "</div></div>";
    return head + (sub === "invoices" ? vInvoices() : sub === "settings" ? vSettings() : vOverview());
  }
  function vOverview() {
    var t0 = new Date(); t0.setHours(0, 0, 0, 0); var from = AR === "today" ? t0.getTime() : t0.getTime() - 6 * 864e5;
    var os = S.orders.filter(function (o) { return o.created >= from; }), ok = os.filter(function (o) { return o.status !== "cancelled"; });
    var rev = ok.reduce(function (a, o) { return a + o.total; }, 0) + (AR === "7d" ? S.hist.reduce(function (a, h) { return a + h.rev; }, 0) : 0);
    var cnt = ok.length + (AR === "7d" ? S.hist.reduce(function (a, h) { return a + h.n; }, 0) : 0);
    var coll = ok.filter(function (o) { return o.paid; }).reduce(function (a, o) { return a + o.total; }, 0);
    var rep = S.customers.filter(function (c) { return c.orders > 1; }).length;
    var days = S.hist.map(function (h) { return { l: new Date(h.d).toLocaleDateString("en-IN", { day: "numeric", month: "short" }), v: h.rev }; }).concat([{ l: "Today", v: S.orders.filter(function (o) { return o.created >= t0.getTime() && o.status !== "cancelled"; }).reduce(function (a, o) { return a + o.total; }, 0) }]);
    var max = Math.max.apply(null, days.map(function (d) { return d.v; })) || 1, W = 700, bw = 54, gap = W / days.length;
    var svg = '<svg class="chart" viewBox="0 0 ' + W + ' 190" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Revenue for the last 7 days">' + days.map(function (d, i) { var h = Math.max(3, d.v / max * 130), x = i * gap + (gap - bw) / 2; return '<rect x="' + x + '" y="' + (158 - h) + '" width="' + bw + '" height="' + h + '" rx="7" fill="' + (i === days.length - 1 ? "#F26419" : "#123524") + '"/><text class="vl" x="' + (x + bw / 2) + '" y="' + (152 - h) + '" text-anchor="middle">' + inr(d.v) + '</text><text class="ax" x="' + (x + bw / 2) + '" y="180" text-anchor="middle">' + d.l + "</text>"; }).join("") + "</svg>";
    var best = {}; ok.forEach(function (o) { o.items.forEach(function (i) { best[i.m] = (best[i.m] || 0) + i.q; }); });
    var bl = Object.keys(best).sort(function (a, b) { return best[b] - best[a]; }).slice(0, 6), bmax = bl.length ? best[bl[0]] : 1;
    var src = { web: 0, wa: 0, phone: 0 }; ok.forEach(function (o) { src[o.src]++; }); var smax = Math.max(1, src.web, src.wa, src.phone);
    var hrs = {}; for (var hh = 10; hh <= 20; hh++) hrs[hh] = 0; S.orders.forEach(function (o) { var x = new Date(o.created).getHours(); if (hrs[x] != null) hrs[x]++; }); var hmax = Math.max.apply(null, Object.keys(hrs).map(function (k) { return hrs[k]; })) || 1;
    return '<div class="bar"><div class="seg"><button type="button" data-act="ar" data-v="today" class="' + (AR === "today" ? "on" : "") + '">Today</button><button type="button" data-act="ar" data-v="7d" class="' + (AR === "7d" ? "on" : "") + '">7 days</button></div></div>' +
      '<div class="kpis"><div class="kpi"><small>Orders</small><b>' + cnt + '</b><i>' + os.filter(function (o) { return o.status === "cancelled"; }).length + ' cancelled</i></div><div class="kpi"><small>Revenue</small><b>' + inr(rev) + '</b><i>' + inr(coll) + ' collected (live orders)</i></div><div class="kpi"><small>Avg order</small><b>' + inr(cnt ? rev / cnt : 0) + '</b></div><div class="kpi"><small>Repeat customers</small><b>' + Math.round(rep / Math.max(1, S.customers.length) * 100) + '%</b></div><div class="kpi hl"><small>Free drinks ready</small><b>' + S.customers.filter(function (c) { return c.stamps >= 7; }).length + "</b></div></div>" +
      '<div class="grid g-21"><div class="card"><div class="card-h"><h2>Revenue, last 7 days</h2><span class="sm muted">Earlier days: sample data</span></div>' + svg + '</div><div class="card"><div class="card-h"><h2>Best sellers</h2></div>' + (bl.length ? '<ul class="hbars">' + bl.map(function (id) { return '<li><span class="lbl">' + esc(dish(id).name) + '</span><span class="t"><span class="f" style="width:' + best[id] / bmax * 100 + '%"></span></span><b>' + best[id] + "</b></li>"; }).join("") + "</ul>" : '<p class="muted sm">No orders in this range.</p>') + "</div></div>" +
      '<div class="grid g2" style="margin-top:14px"><div class="card"><div class="card-h"><h2>Orders by channel</h2></div><ul class="hbars">' + [["web", "🌐 Website/App"], ["wa", "💬 WhatsApp"], ["phone", "📞 Phone"]].map(function (s) { return '<li><span class="lbl">' + s[1] + '</span><span class="t"><span class="f" style="background:var(--tang);width:' + src[s[0]] / smax * 100 + '%"></span></span><b>' + src[s[0]] + "</b></li>"; }).join("") + '</ul></div><div class="card"><div class="card-h"><h2>Busy hours (10 AM – 9 PM)</h2></div><div class="hours">' + Object.keys(hrs).map(function (k) { var a = hrs[k] / hmax, n = +k; return '<div style="background:rgba(18,53,36,' + (0.08 + a * 0.85).toFixed(2) + ");color:" + (a > 0.5 ? "#FAF8F5" : "#123524") + '" title="' + hrs[k] + ' orders">' + (n > 12 ? n - 12 + "p" : n + (n === 12 ? "p" : "a")) + "</div>"; }).join("") + '</div><p class="sm muted" style="margin-top:8px">Darker = more orders. Plan prep around the peaks.</p></div></div>';
  }
  function vInvoices() {
    var q = IF.q.trim().toLowerCase(), list = S.orders.filter(function (o) { var c = cust(o.cid) || {}; return o.status !== "cancelled" && (!q || o.id.toLowerCase().indexOf(q) > -1 || String(c.name).toLowerCase().indexOf(q) > -1); }).sort(function (a, b) { return b.created - a.created; });
    return '<div class="bar"><label class="search"><input type="search" id="i-q" placeholder="Search invoice or customer" aria-label="Search invoices" value="' + esc(IF.q) + '"></label></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Invoice</th><th>Order</th><th>Customer</th><th>Date</th><th>Amount</th><th>Payment</th><th></th></tr></thead><tbody>' +
      list.map(function (o) { var c = cust(o.cid) || {}; return '<tr><td class="mono">INV-' + o.id.slice(3) + '</td><td><button type="button" class="linkish mono" data-act="open-order" data-id="' + o.id + '">' + o.id + "</button></td><td>" + esc(c.name) + '</td><td class="sm">' + dt(o.created) + '</td><td class="mono">' + inr(o.total) + "</td><td>" + payChip(o) + '</td><td><button type="button" class="btn forest xs" data-act="invoice" data-id="' + o.id + '">View / Print</button></td></tr>'; }).join("") + "</tbody></table></div>" + (list.length ? "" : '<div class="empty">No invoices match.</div>');
  }
  function vSettings() {
    var s = S.settings, cfg = window.CRM_CONFIG || {};
    var f = function (k, label, type, ph) { return '<label class="field"><span>' + label + '</span><input data-set="' + k + '" type="' + (type || "text") + '" value="' + esc(s[k]) + '" placeholder="' + esc(ph || "") + '"></label>'; };
    return '<div class="grid g2"><div class="card"><div class="card-h"><h2>Business details</h2></div><div class="fgrid">' + f("name", "Business name") + f("phone", "Business WhatsApp number", "tel", "10-digit number") + f("email", "Email", "email") + f("hours", "Opening hours") + '</div><label class="field" style="margin-top:10px"><span>Kitchen address</span><input data-set="addr" value="' + esc(s.addr) + '"></label></div>' +
      '<div class="card"><div class="card-h"><h2>Kitchen timing (SLA)</h2></div><div class="fgrid">' + f("slaWarn", "Tangerine after (min)", "number") + f("slaLate", "Red after (min)", "number") + f("slaApology", "Apology stamp after (min)", "number") + f("fee", "Delivery fee (₹)", "number") + "</div></div>" +
      '<div class="card"><div class="card-h"><h2>Riders</h2></div><div class="tags">' + S.riders.map(function (r, i) { return '<span class="chip">' + esc(r) + ' <button type="button" class="linkish" data-act="rider-del" data-v="' + i + '" aria-label="Remove ' + esc(r) + '">✕</button></span>'; }).join("") + '</div><div class="row" style="margin-top:10px"><input id="rider-new" style="flex:1;min-width:0;padding:9px 12px;border:1px solid var(--line);border-radius:10px;background:var(--champ)" placeholder="Rider name" aria-label="Rider name"><button type="button" class="btn forest sm" data-act="rider-add">Add rider</button></div></div>' +
      '<div class="card"><div class="card-h"><h2>Data & connection</h2></div><dl class="kv"><dt>Supabase</dt><dd class="sm mono">' + esc(cfg.supabaseUrl || "not set") + '</dd><dt>Website</dt><dd class="sm">' + esc(cfg.websiteUrl || "not set") + '</dd><dt>Data mode</dt><dd><span class="chip warn">Demo data in this browser</span></dd></dl><div class="row" style="margin-top:12px"><button type="button" class="btn ghost sm" data-act="reset" style="color:var(--bad)">Reset demo data</button></div></div></div>';
  }
  function invoiceHtml(o) {
    var c = cust(o.cid) || {}, k = calc(o), s = S.settings;
    return '<div class="inv"><div class="inv-h"><div><h2>' + esc(s.name) + '</h2><p class="sm muted">' + esc(s.addr) + "<br>" + esc(s.email) + (s.phone ? " · +91 " + esc(s.phone) : "") + '</p></div><div class="r"><h2>Invoice</h2><p class="mono">INV-' + o.id.slice(3) + '</p><p class="sm muted">' + dt(o.created) + "</p></div></div>" +
      '<div class="inv-meta"><div><small>Billed to</small><b>' + esc(c.name) + '</b><br><span class="mono sm">+91 ' + esc(c.phone) + "</span></div><div><small>" + (o.ful === "pickup" ? "Pickup" : "Delivery address") + "</small>" + esc(o.ful === "pickup" ? s.addr : (c.addr || [])[o.addrIdx || 0] || "—") + '</div><div><small>Order</small><span class="mono">' + o.id + "</span><br>" + SRC[o.src] + "</div><div><small>Payment</small>" + (o.pay === "upi" ? "UPI" : "Cash") + " · " + (o.paid ? "Paid" : "Due") + "</div></div>" +
      '<div class="inv-items"><div class="hd"><span>Item</span><span>Qty</span><span>Rate</span><span>Amount</span></div>' + o.items.map(function (i) { var d = dish(i.m); return "<div><span>" + esc(d.name) + "</span><span>" + i.q + "</span><span>" + inr(d.price) + "</span><span>" + inr(d.price * i.q) + "</span></div>"; }).join("") + "</div>" +
      '<div class="inv-tot"><div><span>Subtotal</span><span class="mono">' + inr(k.sub) + "</span></div>" + (k.disc ? '<div><span>Free drink reward</span><span class="mono">−' + inr(k.disc) + "</span></div>" : "") + (o.ful === "delivery" ? '<div><span>Delivery</span><span class="mono">' + (k.fee ? inr(k.fee) : "Free") + "</span></div>" : "") + '<div class="g"><span>Total</span><span class="mono">' + inr(o.total) + "</span></div></div>" +
      '<div class="inv-foot"><span>Loyalty: ' + (c.stamps != null ? c.stamps : 0) + "/7 stamps · 7 stamps = a free drink of choice</span><span>Thank you for choosing thé Sip &amp; Soul 💚</span></div></div>";
  }

  /* ---------- events ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-act]"); if (!t) return;
    if (t.tagName === "INPUT" || t.tagName === "SELECT") return;
    var a = t.dataset.act, id = t.dataset.id, v = t.dataset.v, o, c;
    switch (a) {
      case "quick": go(base() + "?new=1"); break;
      case "quick-for": c = cust(id); Q = freshQ(); Q.phone = c.phone; Q.cid = c.id; history.replaceState(null, "", base() + "?new=1"); openDrawer(dQuick(), true); drawer.dataset.quick = "1"; qRender(); break;
      case "close-drawer": closeDrawer(); break;
      case "mode": L.mode = v; render(); break;
      case "src": L.src = v; render(); break;
      case "open-order": go(base() + "?o=" + id); break;
      case "open-cust": go(base() + "?c=" + id); break;
      case "adv": o = ord(id); if (t.dataset.to === "rider") riderModal(o); else advance(o, t.dataset.to); break;
      case "paid": o = ord(id); o.paid = true; save(); toast(o.id + " marked paid."); render(); break;
      case "cancel": o = ord(id); confirmModal("Cancel order " + o.id + "?", "The customer won't earn a stamp for this order.", "Cancel order", function () { o.status = "cancelled"; var cc = cust(o.cid); if (cc) queue(cc, "Order cancelled", "Hi " + cc.name + ", your order " + o.id + " has been cancelled. Please call or WhatsApp us if you have questions.", o); save(); toast(o.id + " cancelled.", true); render(); }); break;
      case "invoice": o = ord(id); openModal('<div class="row no-print"><h2>Invoice</h2><span class="sp"></span><button type="button" class="btn forest sm" data-act="print">Print / Save PDF</button><button type="button" class="icon-x" data-act="close-modal" aria-label="Close">✕</button></div>' + invoiceHtml(o), true); break;
      case "print": window.print(); break;
      case "close-modal": closeModal(); break;
      case "apology": c = cust(id); c.stamps = Math.min(7, c.stamps + 1); c.log.push({ t: now(), k: "stamp", text: "+1 apology stamp (manual)" }); queue(c, "Apology stamp", "Hi " + c.name + ", we're sorry for the trouble. We've added 1 bonus stamp to your thé Sip & Soul card. 💚"); if (c.stamps >= 7 && S.rules.reward && !c.rewardSent) rewardMsg(c); save(); toast("Apology stamp added for " + esc(c.name) + "."); render(); break;
      case "redeem": c = cust(id); confirmModal("Redeem free drink for " + esc(c.name) + "?", "Their card resets to 0/7. To apply it to a new order instead, use Quick Order and switch on “Redeem free drink”.", "Redeem now", function () { c.stamps = 0; c.rewardSent = false; c.log.push({ t: now(), k: "reward", text: "Free drink redeemed at the counter" }); save(); toast("Free drink redeemed for " + esc(c.name) + ". Card reset."); render(); }); break;
      case "send-reward": c = cust(id); c.rewardSent = false; rewardMsg(c); save(); render(); break;
      case "nudge": c = cust(id); queue(c, "Almost there", "Hi " + c.name + ", you're just " + (7 - c.stamps) + " stamp" + (7 - c.stamps === 1 ? "" : "s") + " away from a free drink at thé Sip & Soul! ☕"); save(); toast("Nudge queued for " + esc(c.name) + "."); render(); break;
      case "winback": c = cust(id); queue(c, "Win-back", "Hi " + c.name + ", we miss you at thé Sip & Soul! Your stamp card is waiting at " + c.stamps + "/7. Come by for your favourite drink. 💚"); save(); toast("Win-back message queued for " + esc(c.name) + "."); render(); break;
      case "diet": c = cust(id); var ix = c.diet.indexOf(v); if (ix > -1) c.diet.splice(ix, 1); else c.diet.push(v); save(); render(); break;
      case "q-add": var it = Q.cart.filter(function (i) { return i.m === id; })[0]; if (it) it.q++; else Q.cart.push({ m: id, q: 1 }); qTiles(); qCart(); qPay(); break;
      case "q-dec": Q.cart = Q.cart.map(function (i) { return i.m === id ? { m: i.m, q: i.q - 1 } : i; }).filter(function (i) { return i.q > 0; }); qTiles(); qCart(); qPay(); break;
      case "q-reorder": o = ord(id); Q.cart = o.items.map(function (i) { return { m: i.m, q: i.q }; }).filter(function (i) { var d = dish(i.m); return d.live && d.stock !== "out"; }); Q.ful = o.ful; Q.note = o.note; var n = $("#q-note"); if (n) n.value = o.note; qRender(); toast("Last order added to cart."); break;
      case "q-create": qCreate(); break;
      case "mcat": MF.cat = v; render(); break;
      case "ctier": CF.tier = v; render(); break;
      case "add-dish": dishModal(); break;
      case "nav": location.hash = v; break;
      case "ar": AR = v; render(); break;
      case "rider-add": var rn = $("#rider-new"); if (rn && rn.value.trim()) { S.riders.push(rn.value.trim()); save(); render(); } break;
      case "rider-del": S.riders.splice(+v, 1); save(); render(); break;
      case "reset": confirmModal("Reset demo data?", "This clears orders, customers and settings stored in this browser.", "Reset", function () { localStorage.removeItem(KEY); S = seed(); save(); toast("Demo data reset."); render(); }); break;
    }
  });
  document.addEventListener("change", function (e) {
    var t = e.target, a = t.dataset.act, m;
    if (a === "delayed") { L.delayed = t.checked; render(); }
    else if (a === "mprice") { m = dish(t.dataset.id); m.price = Math.max(0, Math.round(+t.value || 0)); m.confirm = false; save(); toast(esc(m.name) + " price set to " + inr(m.price) + "."); render(); }
    else if (a === "mprep") { m = dish(t.dataset.id); m.prep = Math.min(60, Math.max(1, Math.round(+t.value || 1))); save(); }
    else if (a === "mstock") { m = dish(t.dataset.id); m.stock = t.value; if (m.stock === "out") m.live = false; save(); toast(esc(m.name) + ": " + t.options[t.selectedIndex].text + (m.stock === "out" ? " · hidden from website" : "") + "."); render(); }
    else if (a === "mlive") { m = dish(t.dataset.id); if (t.checked && m.stock === "out") { t.checked = false; toast("Set " + esc(m.name) + " back in stock first.", true); return; } m.live = t.checked; save(); toast(esc(m.name) + (m.live ? " is live on the website." : " is hidden from the website.")); render(); }
    else if (a === "rule") { S.rules[t.dataset.v] = t.checked; save(); toast("Rule " + (t.checked ? "switched on." : "switched off.")); render(); }
    else if (t.dataset.set) { var k = t.dataset.set; S.settings[k] = t.type === "number" ? Math.max(0, +t.value || 0) : t.value; save(); toast("Settings saved."); }
    else if (t.name === "q-src") Q.src = t.value;
    else if (t.name === "q-ful") { Q.ful = t.value; qRender(); }
    else if (t.name === "q-pay") Q.pay = t.value;
    else if (t.id === "q-addr") { Q.addrIdx = t.value === "new" ? "new" : +t.value; qRender(); }
    else if (t.id === "q-redeem") { Q.redeem = t.checked; qCart(); qPay(); }
  });
  document.addEventListener("input", function (e) {
    var t = e.target;
    if (t.id === "l-q") { L.q = t.value; $("#l-body").innerHTML = liveBody(filtered()); }
    else if (t.id === "m-q") { MF.q = t.value; keepFocus(t.id); }
    else if (t.id === "c-q") { CF.q = t.value; keepFocus(t.id); }
    else if (t.id === "i-q") { IF.q = t.value; keepFocus(t.id); }
    else if (t.id === "q-phone") { Q.phone = t.value; qLookup(); }
    else if (t.id === "q-name") Q.name = t.value;
    else if (t.id === "q-newaddr") Q.newAddr = t.value;
    else if (t.id === "q-note") Q.note = t.value;
    else if (t.id === "q-search") { Q.q = t.value; qTiles(); }
  });
  function keepFocus(id) {
    var el = $("#" + id), pos = el.selectionStart, r = route();
    view.innerHTML = r.page === "menu" ? vMenu() : r.page === "customers" ? vCustomers() : vAnalytics(r);
    var n = $("#" + id); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} }
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { if (!modalWrap.hidden) closeModal(); else if (!drawerWrap.hidden) closeDrawer(); }
  });
  modalWrap.addEventListener("click", function (e) { if (e.target === modalWrap) closeModal(); });

  function confirmModal(title, body, okLabel, fn) {
    openModal("<h2>" + title + '</h2><p class="muted">' + body + '</p><div class="m-actions"><button type="button" class="btn ghost" data-act="close-modal">Keep</button><button type="button" class="btn badb" id="m-ok">' + okLabel + "</button></div>");
    $("#m-ok").addEventListener("click", function () { closeModal(); fn(); });
  }
  function riderModal(o) {
    openModal("<h2>Assign rider · " + o.id + '</h2><label class="field"><span>Rider</span><select id="m-rider">' + S.riders.map(function (r) { return "<option>" + esc(r) + "</option>"; }).join("") + '<option value="">Other</option></select></label><div class="m-actions"><button type="button" class="btn ghost" data-act="close-modal">Cancel</button><button type="button" class="btn tang" id="m-ok">Send out for delivery</button></div>');
    $("#m-ok").addEventListener("click", function () { o.rider = $("#m-rider").value; closeModal(); advance(o, "out"); });
  }
  function dishModal() {
    openModal('<h2>Add new dish</h2><label class="field"><span>Name (as on your menu)</span><input id="d-name"></label><div class="fgrid"><label class="field"><span>Category</span><select id="d-cat">' + cats().map(function (c) { return "<option>" + esc(c) + "</option>"; }).join("") + '</select></label><label class="field"><span>Price (₹)</span><input id="d-price" type="number" min="0"></label><label class="field"><span>Prep time (mins)</span><input id="d-prep" type="number" min="1" value="5"></label><label class="field"><span>Type</span><select id="d-bev"><option value="1">Beverage</option><option value="0">Bite</option></select></label></div><p class="err" id="d-err"></p><div class="m-actions"><button type="button" class="btn ghost" data-act="close-modal">Cancel</button><button type="button" class="btn tang" id="m-ok">Add dish</button></div>');
    $("#m-ok").addEventListener("click", function () {
      var n = $("#d-name").value.trim(), p = Math.round(+$("#d-price").value);
      if (!n) return ($("#d-err").textContent = "Enter the dish name.");
      if (!(p > 0)) return ($("#d-err").textContent = "Enter a price above 0.");
      S.menu.push({ id: "m" + now(), name: n, cat: $("#d-cat").value, price: p, prep: Math.max(1, Math.round(+$("#d-prep").value || 5)), stock: "in", live: true, bev: $("#d-bev").value === "1" });
      save(); closeModal(); toast(esc(n) + " added to the menu."); render();
    });
  }

  /* ---------- live timers ---------- */
  function tick() {
    document.querySelectorAll("[data-since]").forEach(function (el) { var ms = now() - +el.dataset.since; el.textContent = slaText(ms); el.className = "sla " + slaClass(ms); var card = el.closest(".ocard"); if (card) card.classList.toggle("late", slaClass(ms) === "r"); });
  }
  setInterval(tick, 1000);
  setInterval(function () { var before = S.msgs.length; slaCheck(); if (S.msgs.length !== before && drawerWrap.hidden) render(); }, 15000);

  var b = $("#banner"); b.innerHTML = "<b>Demo mode</b><span>Sample orders and customers using your menu, saved in this browser. Items marked “price to confirm” use sample prices.</span>"; b.classList.add("show");
  window.addEventListener("hashchange", render);
  slaCheck(); render();
})();
