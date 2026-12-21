/* thé Sip & Soul: private order tracking page (token in ?t=). Polls every 15 seconds. */
(function () {
  "use strict";
  var D = window.SIPSOUL, ui = D.ui, CFG = window.SIPSOUL_CONFIG || {};
  var box = document.querySelector("[data-track]");
  var t = new URLSearchParams(location.search).get("t") || "";
  var esc = ui.esc, rupee = ui.rupee, timer = null;
  var STEPS = {
    DELIVERY: [["NEW", "Order placed", "ph-receipt"], ["CONFIRMED", "Confirmed", "ph-check"], ["PREPARING", "Preparing", "ph-cooking-pot"], ["PACKED", "Packed", "ph-package"], ["OUT_FOR_DELIVERY", "Out for delivery", "ph-moped"], ["DELIVERED", "Delivered", "ph-house-line"]],
    PICKUP: [["NEW", "Order placed", "ph-receipt"], ["CONFIRMED", "Confirmed", "ph-check"], ["PREPARING", "Preparing", "ph-cooking-pot"], ["PACKED", "Ready for pickup", "ph-bag"], ["DELIVERED", "Picked up", "ph-hand-heart"]]
  };
  function time(iso) { return iso ? new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(iso)) : ""; }
  function recent() {
    var h = []; try { h = JSON.parse(localStorage.getItem("sipsoul_orders") || "[]"); } catch (e) {}
    if (!h.length) return '<p class="body-6 muted">Open the tracking link from your order confirmation or WhatsApp message.</p>';
    return '<div style="display:grid;gap:var(--s75)"><p class="title-4">Your recent orders on this device</p>' + h.map(function (o) {
      return '<a class="btn btn-ghost button-sm" style="justify-content:space-between" href="track.html?t=' + encodeURIComponent(o.t) + '"><span>' + esc(o.n) + '</span><i class="ph ph-arrow-right" aria-hidden="true"></i></a>'; }).join("") + '</div>';
  }
  function render(d) {
    if (!d || d.state === "NOT_FOUND") {
      box.innerHTML = '<div class="empty"><i class="ph ph-magnifying-glass" aria-hidden="true"></i><h1 class="heading-5">We could not find this order</h1><p class="body-6 muted">The link may be incomplete. Check the link in your message or call us.</p>' + recent() + '</div>'; return false;
    }
    if (d.state === "DELIVERED") {
      box.innerHTML = '<div class="done"><span class="tick" aria-hidden="true"><i class="ph ph-heart"></i></span><p class="caption-3 accent">Order ' + esc(d.order_number) + ' ' + (d.fulfilment === "PICKUP" ? "collected" : "delivered") + '</p>' +
        '<h1 class="heading-4">Thank you for choosing Sip &amp; Soul</h1>' +
        '<p class="body-3 muted" style="max-width:520px">We hope you enjoyed your experience with us. It was our pleasure serving you. We look forward to welcoming you again.</p>' +
        '<p class="title-3">Sip &amp; Soul, Nourish What Matters.</p>' +
        '<p class="caption-2 muted">For your privacy, order details are no longer shown on this link. Your loyalty stamp has been added.</p>' +
        '<a class="btn btn-primary button-md" href="menu.html">Order again</a></div>'; return false;
    }
    if (d.state === "CANCELLED") {
      box.innerHTML = '<div class="done"><span class="tick" aria-hidden="true" style="background:#FBE4E0"><i class="ph ph-x" style="color:var(--danger)"></i></span><p class="caption-3 accent">Order ' + esc(d.order_number) + '</p>' +
        '<h1 class="heading-4">This order was cancelled</h1><p class="body-3 muted">If you already paid, we will contact you about your refund.' + (d.phone ? " Questions? Call " + esc(d.phone) + "." : "") + '</p>' +
        '<a class="btn btn-primary button-md" href="menu.html">Back to the menu</a></div>'; return false;
    }
    var steps = STEPS[d.fulfilment] || STEPS.DELIVERY, cur = d.status === "ON_HOLD" ? (d.hold_from || "NEW") : d.status;
    var idx = steps.findIndex(function (s) { return s[0] === cur; });
    var at = {}; (d.timeline || []).forEach(function (h) { at[h.status] = h.at; });
    var tl = steps.map(function (s, i) {
      var cls = i < idx ? "done-step" : i === idx ? "now" : "";
      return '<li class="' + cls + '"><span class="dot2"><i class="ph ' + s[2] + '" aria-hidden="true"></i></span><div><p class="title-3">' + s[1] + (i === idx ? ' <span class="pill caption-4">Now</span>' : "") + '</p>' +
        '<p class="caption-2 muted">' + (at[s[0]] ? time(at[s[0]]) : i > idx ? "Waiting" : "") + '</p></div></li>';
    }).join("");
    var items = (d.items || []).map(function (i) {
      var ex = (i.addons || []).map(function (a) { return a.name; }); if (i.sweetness) ex.push(i.sweetness);
      return '<div><span class="body-6">' + i.quantity + ' x ' + esc(i.name) + (ex.length ? '<br><span class="caption-5 muted">' + esc(ex.join(", ")) + '</span>' : "") + '</span><span class="body-4">' + rupee(i.line_total) + '</span></div>';
    }).join("");
    var invUrl = ui.api + "/functions/v1/order-invoice?t=" + encodeURIComponent(t);
    var thr = d.loyalty ? d.loyalty.threshold : 7, have = d.loyalty ? d.loyalty.cycle_stamps : 0, st = "";
    for (var k = 0; k < thr; k++) st += '<i class="' + (k < have ? "on" : "") + '"></i>';
    box.innerHTML =
      '<div style="display:grid;gap:var(--s75)"><p class="caption-3 accent">Order ' + esc(d.order_number) + '</p>' +
      '<h1 class="heading-4">' + (d.status === "ON_HOLD" ? "Your order is on hold for a moment" : "Hi " + esc(d.first_name) + ", " + ({ NEW: "we have received your order", CONFIRMED: "your order is confirmed", PREPARING: "your order is being prepared", PACKED: d.fulfilment === "PICKUP" ? "your order is ready for pickup" : "your order is packed", OUT_FOR_DELIVERY: "your order is on the way" }[cur] || "here is your order")) + '</h1>' +
      '<p class="body-6 muted">' + (d.fulfilment === "PICKUP" ? "Pickup from " + esc(d.pickup_address || "our kitchen") : "Delivery to " + esc(d.area || "your address")) + ' \u00B7 ' + (d.scheduled_for ? time(d.scheduled_for) : "As soon as possible") + ' \u00B7 ' + esc(d.phone_masked) + '</p></div>' +
      (d.status === "ON_HOLD" ? '<div class="notice warn"><i class="ph ph-pause-circle" aria-hidden="true"></i><p class="body-6">We have paused your order briefly. We will update you or call you shortly.</p></div>' : "") +
      '<ol class="timeline">' + tl + '</ol>' +
      '<div class="track-items">' + items +
        (Number(d.discount) > 0 ? '<div><span class="body-6 muted">Loyalty reward</span><span class="body-4">\u2212 ' + rupee(d.discount) + '</span></div>' : "") +
        (d.fulfilment === "DELIVERY" ? '<div><span class="body-6 muted">Delivery</span><span class="body-4">' + (Number(d.delivery_fee) ? rupee(d.delivery_fee) : "Free") + '</span></div>' : "") +
        '<div style="border-top:1px solid var(--line);padding-top:var(--s75)"><span class="title-3">Total</span><span class="heading-6">' + rupee(d.total) + '</span></div></div>' +
      '<div class="notice' + (d.payment_status === "PAID" ? "" : " warn") + '"><i class="ph ' + (d.payment_status === "PAID" ? "ph-check-circle" : "ph-wallet") + '" aria-hidden="true"></i><p class="body-6">' +
        (d.payment_status === "PAID" ? "Payment received. Thank you." : d.payment_method === "UPI" ? "UPI payment pending verification" + (d.upi_id ? ". Paid to " + esc(d.upi_id) : "") + "." : (d.fulfilment === "PICKUP" ? "Pay by cash at pickup." : "Pay by cash on delivery.")) + '</p></div>' +
      '<div style="display:grid;gap:var(--s75)"><p class="title-4">Loyalty card</p><div class="mini-stamps">' + st + '</div><p class="caption-2 muted">' + have + ' of ' + thr + ' stamps. This order adds a stamp once it is ' + (d.fulfilment === "PICKUP" ? "collected" : "delivered") + '.</p></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:var(--s100)">' +
        (d.has_invoice ? '<a class="btn btn-primary button-md" href="' + invUrl + '" target="_blank" rel="noopener"><i class="ph ph-file-pdf" aria-hidden="true"></i>Download invoice</a>' : '<span class="caption-2 muted">Your invoice is being prepared.</span>') +
        (d.phone ? '<a class="btn btn-ghost button-md" href="tel:' + esc(String(d.phone).replace(/\s/g, "")) + '"><i class="ph ph-phone" aria-hidden="true"></i>Call us</a>' : "") +
      '</div><p class="caption-5 muted" aria-live="polite">This page updates automatically.</p>';
    return true;
  }
  function load() {
    if (!ui.live() && !(CFG.supabaseUrl && CFG.supabaseAnonKey)) { box.innerHTML = '<div class="empty"><i class="ph ph-plug" aria-hidden="true"></i><h1 class="heading-5">Tracking is being set up</h1><p class="body-6 muted">Please message us on WhatsApp for your order status.</p></div>'; return; }
    if (t.length < 32) { render(null); return; }
    ui.rpc("get_tracking", { p_token: t }).then(function (d) {
      var keep = render(d); clearTimeout(timer);
      if (keep) timer = setTimeout(function () { if (document.visibilityState === "visible") load(); else document.addEventListener("visibilitychange", function v() { document.removeEventListener("visibilitychange", v); load(); }); }, 15000);
    }).catch(function () {
      box.innerHTML = '<div class="notice err"><i class="ph ph-wifi-slash" aria-hidden="true"></i><p class="body-6">We could not load your order. Check your connection; we will retry in a few seconds.</p></div>';
      timer = setTimeout(load, 8000);
    });
  }
  D.ready.then(load);
})();
