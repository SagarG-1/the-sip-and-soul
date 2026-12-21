// Orders: list + kanban board, filters, three part layout, detail preview with actions.
import { sb, state, callFn, loadSettings } from "./app.js";
import { $, $$, esc, money, dt, ago, phoneFmt, STATUS, PAY, statusChip, payChip, fulfilChip, payMethod, statusLabel, toast, dialog, friendlyError, busy, skeleton, stamps } from "./ui.js";

const FLOW = ["NEW", "CONFIRMED", "PREPARING", "PACKED", "OUT_FOR_DELIVERY", "DELIVERED"];
const BOARD = ["NEW", "CONFIRMED", "PREPARING", "PACKED", "OUT_FOR_DELIVERY", "ON_HOLD"];
let root, orders = [], sel = null, mode = localStorage.getItem("crm_orders_mode") || "list";
let f = { q: "", status: "OPEN", method: "", pay: "", fulfil: "", day: "" };
let onChange, timer;

export async function mount(el, { id, params }) {
  root = el;
  if (params.q != null) f.q = params.q;
  if (params.status) f.status = params.status;
  if (params.day) { f.day = params.day; f.status = "ALL"; }
  if (params.pay) f.pay = params.pay;
  sel = id || null;
  el.innerHTML = `
  <div class="page-head"><div><h1 class="h3">Orders</h1><p class="muted" data-sub>Live orders from the website</p></div>
    <div class="seg-toggle" role="tablist" aria-label="View"><button data-mode="list" role="tab"><i class="ph ph-rows"></i>List</button><button data-mode="board" role="tab"><i class="ph ph-kanban"></i>Board</button></div></div>
  <div class="status-strip" data-strip></div>
  <div class="filters">
    <label class="search-in"><i class="ph ph-magnifying-glass"></i><input data-f="q" placeholder="Order number, name or phone" value="${esc(f.q)}" aria-label="Search orders"></label>
    <select data-f="fulfil" aria-label="Order type"><option value="">Pickup and delivery</option><option value="PICKUP">Pickup</option><option value="DELIVERY">Delivery</option></select>
    <select data-f="method" aria-label="Payment method"><option value="">All payment methods</option><option value="UPI">UPI</option><option value="COD">Cash</option></select>
    <select data-f="pay" aria-label="Payment status"><option value="">Any payment status</option>${Object.keys(PAY).map((k) => `<option value="${k}">${PAY[k].label}</option>`).join("")}</select>
    <input type="date" data-f="day" value="${esc(f.day)}" aria-label="Order date">
    <button class="btn ghost sm" data-clear><i class="ph ph-x"></i>Clear</button>
  </div>
  <div class="orders-layout"><section class="orders-list" data-list aria-label="Orders">${skeleton(6, 72)}</section><aside class="order-detail" data-detail aria-label="Order details"></aside></div>`;
  ["fulfil", "method", "pay"].forEach((k) => ($(`[data-f=${k}]`, el).value = f[k]));
  el.addEventListener("input", onInput); el.addEventListener("change", onInput); el.addEventListener("click", onClick);
  setMode(mode, false);
  onChange = (e) => { clearTimeout(timer); timer = setTimeout(() => load(true), 400); };
  document.addEventListener("crm:orders-changed", onChange);
  await load();
  if (sel) openDetail(sel);
}
export function unmount() { document.removeEventListener("crm:orders-changed", onChange); }

function onInput(e) {
  const k = e.target.dataset.f; if (!k) return;
  f[k] = e.target.value; if (k === "day" && f.day) f.status = "ALL";
  clearTimeout(timer); timer = setTimeout(load, k === "q" ? 300 : 0);
}
function onClick(e) {
  const m = e.target.closest("[data-mode]"); if (m) return setMode(m.dataset.mode);
  const s = e.target.closest("[data-st]"); if (s) { f.status = s.dataset.st; return load(); }
  if (e.target.closest("[data-clear]")) { f = { q: "", status: "OPEN", method: "", pay: "", fulfil: "", day: "" }; $$("[data-f]", root).forEach((i) => (i.value = "")); return load(); }
  const row = e.target.closest("[data-oid]"); if (row && !e.target.closest("button")) { openDetail(row.dataset.oid); return; }
  const q = e.target.closest("[data-quick]"); if (q) { const o = orders.find((x) => x.id === q.dataset.oid2); if (o) changeStatus(o, q.dataset.quick, q); }
}
function setMode(m, reload = true) {
  mode = m; localStorage.setItem("crm_orders_mode", m);
  $$("[data-mode]", root).forEach((b) => b.setAttribute("aria-selected", b.dataset.mode === m));
  root.querySelector(".orders-layout").classList.toggle("board-mode", m === "board");
  if (reload) render();
}

async function load(silent) {
  let q = sb.from("orders").select("id,order_number,customer_id,customer_name,customer_phone,created_at,total,payment_method,payment_status,status,hold_from,fulfilment,scheduled_for,delivery_address,reward_id")
    .order("created_at", { ascending: false }).limit(300);
  if (f.q) { const s = f.q.replace(/[%,()]/g, ""); const digits = s.replace(/\D/g, ""); q = q.or(`order_number.ilike.%${s}%,customer_name.ilike.%${s}%${digits.length >= 4 ? `,customer_phone.ilike.%${digits}%` : ""}`); }
  if (f.fulfil) q = q.eq("fulfilment", f.fulfil);
  if (f.method) q = q.eq("payment_method", f.method);
  if (f.pay) q = q.eq("payment_status", f.pay);
  if (f.day) { const from = new Date(f.day + "T00:00:00+05:30"); q = q.gte("created_at", from.toISOString()).lt("created_at", new Date(+from + 86400000).toISOString()); }
  else if (f.status === "ALL" || f.status === "DELIVERED" || f.status === "CANCELLED") q = q.gte("created_at", new Date(Date.now() - 60 * 86400000).toISOString());
  const { data, error } = await q;
  if (error) { $("[data-list]", root).innerHTML = `<div class="empty-state"><i class="ph ph-warning-circle"></i><p>${esc(error.message)}</p></div>`; return; }
  orders = data || []; render();
  if (sel && silent) openDetail(sel, true);
}

function visible() {
  if (f.status === "OPEN") return orders.filter((o) => !["DELIVERED", "CANCELLED"].includes(o.status));
  if (f.status === "ALL") return orders;
  return orders.filter((o) => o.status === f.status);
}
function nextStep(o) {
  const m = { NEW: "CONFIRMED", CONFIRMED: "PREPARING", PREPARING: "PACKED", PACKED: o.fulfilment === "DELIVERY" ? "OUT_FOR_DELIVERY" : "DELIVERED", OUT_FOR_DELIVERY: "DELIVERED", ON_HOLD: o.hold_from || null };
  return m[o.status] || null;
}
const ACTION = { CONFIRMED: "Confirm order", PREPARING: "Start preparing", PACKED: "Mark packed", OUT_FOR_DELIVERY: "Out for delivery", DELIVERED: "Mark delivered" };
const actionLabel = (to, o) => to === "PACKED" && o.fulfilment === "PICKUP" ? "Ready for pickup" : to === "DELIVERED" && o.fulfilment === "PICKUP" ? "Mark picked up" : to === "NEW" ? "Resume order" : (o.status === "ON_HOLD" ? "Resume: " + statusLabel(to, o.fulfilment) : ACTION[to]);

function render() {
  const counts = {}; orders.forEach((o) => (counts[o.status] = (counts[o.status] || 0) + 1));
  const open = orders.filter((o) => !["DELIVERED", "CANCELLED"].includes(o.status)).length;
  $("[data-strip]", root).innerHTML = [["OPEN", "Open", open, "#0F5C45", "#E6EFEB"], ...Object.keys(STATUS).map((k) => [k, STATUS[k].label, counts[k] || 0, STATUS[k].c, STATUS[k].bg]), ["ALL", "All", orders.length, "#334", "#eee"]]
    .map(([k, l, n, c, bg]) => `<button class="st-btn${f.status === k ? " on" : ""}" data-st="${k}" style="--c:${c};--bg:${bg}"><span>${l}</span><b>${n}</b></button>`).join("");
  $("[data-sub]", root).textContent = `${open} open order${open === 1 ? "" : "s"}${f.day ? " · " + f.day : ""}`;
  const list = $("[data-list]", root), rows = visible();
  if (mode === "board") return renderBoard(list);
  if (!rows.length) { list.innerHTML = `<div class="empty-state"><i class="ph ph-receipt"></i><h2 class="h6">No orders here</h2><p class="muted">${f.status === "OPEN" ? "New website orders appear here instantly with a chime." : "Try another filter or clear the search."}</p></div>`; return; }
  list.innerHTML = rows.map((o) => {
    const nx = nextStep(o);
    return `<article class="o-row${sel === o.id ? " sel" : ""}" data-oid="${o.id}" style="--c:${STATUS[o.status].c}" tabindex="0">
      <div class="o-main"><div class="o-top"><b>${esc(o.order_number)}</b>${statusChip(o.status, o.fulfilment)}</div>
        <p class="o-name">${esc(o.customer_name)} <span class="muted">· ${esc(phoneFmt(o.customer_phone))}</span></p>
        <p class="muted sm">${fulfilChip(o.fulfilment)} ${o.scheduled_for ? `<span class="chip plain"><i class="ph ph-clock"></i>${dt(o.scheduled_for)}</span>` : ""} <span>${ago(o.created_at)}</span></p></div>
      <div class="o-side"><b>${money(o.total)}</b><span class="sm">${payMethod(o.payment_method, o.fulfilment)}</span>${payChip(o.payment_status)}
        ${nx ? `<button class="btn primary xs" data-quick="${nx}" data-oid2="${o.id}">${esc(actionLabel(nx, o))}</button>` : ""}</div></article>`;
  }).join("");
}

function renderBoard(list) {
  const rows = orders.filter((o) => BOARD.includes(o.status));
  list.innerHTML = `<div class="board">${BOARD.map((s) => {
    const col = rows.filter((o) => o.status === s);
    return `<section class="col" data-col="${s}" style="--c:${STATUS[s].c};--bg:${STATUS[s].bg}"><header><i class="ph ${STATUS[s].icon}"></i>${STATUS[s].label}<b>${col.length}</b></header>
      <div class="col-body" data-drop="${s}">${col.map((o) => `<article class="card-o" draggable="true" data-oid="${o.id}" tabindex="0">
        <div class="o-top"><b>${esc(o.order_number)}</b><span>${money(o.total)}</span></div><p>${esc(o.customer_name)}</p>
        <p class="sm muted">${fulfilChip(o.fulfilment)} ${payChip(o.payment_status)}</p><p class="sm muted">${ago(o.created_at)}</p></article>`).join("") || `<p class="col-empty">Drop orders here</p>`}</div></section>`;
  }).join("")}</div><p class="muted sm" style="margin-top:8px"><i class="ph ph-hand-grabbing"></i> Drag a card to the next column to update its status. Invalid moves are blocked.</p>`;
  let dragId = null;
  $$(".card-o", list).forEach((c) => {
    c.addEventListener("dragstart", (e) => { dragId = c.dataset.oid; c.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; });
    c.addEventListener("dragend", () => c.classList.remove("dragging"));
  });
  $$("[data-drop]", list).forEach((z) => {
    z.addEventListener("dragover", (e) => { e.preventDefault(); z.classList.add("over"); });
    z.addEventListener("dragleave", () => z.classList.remove("over"));
    z.addEventListener("drop", (e) => { e.preventDefault(); z.classList.remove("over"); const o = orders.find((x) => x.id === dragId); if (o && o.status !== z.dataset.drop) changeStatus(o, z.dataset.drop); });
  });
}

/* ---------- status / payment actions ---------- */
async function changeStatus(o, to, btn) {
  if (to === "CANCELLED" || to === "DELIVERED") {
    const ok = await dialog({ title: to === "CANCELLED" ? `Cancel order ${o.order_number}?` : `${o.fulfilment === "PICKUP" ? "Mark as picked up" : "Mark as delivered"}?`,
      body: to === "CANCELLED" ? `<p>The customer will be told the order is cancelled. Stock and any applied reward are restored.</p>` : `<p>This closes the order, adds a loyalty stamp and sends the thank you message. The tracking link stops showing details.</p>`,
      input: { label: "Note (optional)", placeholder: to === "CANCELLED" ? "Reason for cancelling" : "", textarea: true }, confirm: to === "CANCELLED" ? "Cancel order" : "Confirm", danger: to === "CANCELLED", cancel: "Go back" });
    if (ok === null) return;
    return run(o, to, typeof ok === "string" ? ok : null, btn);
  }
  if (to === "ON_HOLD") { const note = await dialog({ title: `Put ${o.order_number} on hold?`, input: { label: "Reason (optional)", textarea: true }, confirm: "Put on hold" }); if (note === null) return; return run(o, to, note, btn); }
  return run(o, to, null, btn);
}
async function run(o, to, note, btn) {
  await busy(btn, async () => {
    const { error } = await sb.rpc("set_order_status", { p_order: o.id, p_to: to, p_note: note || null });
    if (error) { toast(friendlyError(error), "err"); return; }
    toast(`${o.order_number}: ${statusLabel(to, o.fulfilment)}`);
    callFn("notify", {}).then((r) => { if (r?.results?.some((x) => x.status === "SENT")) toast("Customer notified on WhatsApp"); }).catch(() => {});
    await load(true);
  });
}

/* ---------- detail ---------- */
async function openDetail(id, silent) {
  sel = id; $$(".o-row", root).forEach((r) => r.classList.toggle("sel", r.dataset.oid === id));
  const box = $("[data-detail]", root); root.querySelector(".orders-layout").classList.add("has-detail");
  if (!silent) box.innerHTML = `<div class="detail-in">${skeleton(5, 90)}</div>`;
  if (history.replaceState) history.replaceState(null, "", "#/orders/" + id);
  const [o, items, hist, pay, inv, notes] = await Promise.all([
    sb.from("orders").select("*").eq("id", id).single(),
    sb.from("order_items").select("*").eq("order_id", id),
    sb.from("order_status_history").select("*").eq("order_id", id).order("created_at"),
    sb.from("payments").select("*").eq("order_id", id).maybeSingle(),
    sb.from("invoices").select("*").eq("order_id", id).order("version", { ascending: false }),
    sb.from("notification_queue").select("*").eq("order_id", id).order("created_at"),
  ]);
  if (o.error) { box.innerHTML = `<div class="detail-in"><p>${esc(o.error.message)}</p></div>`; return; }
  const ord = o.data;
  const [la, rw] = await Promise.all([
    sb.from("loyalty_accounts").select("*").eq("customer_id", ord.customer_id).maybeSingle(),
    sb.from("rewards").select("*").eq("customer_id", ord.customer_id).eq("status", "AVAILABLE"),
  ]);
  const S = await loadSettings();
  const nx = nextStep(ord), closed = ["DELIVERED", "CANCELLED"].includes(ord.status);
  const a = ord.delivery_address || {};
  const steps = FLOW.filter((s) => ord.fulfilment === "DELIVERY" || s !== "OUT_FOR_DELIVERY");
  const reached = new Set((hist.data || []).map((h) => h.to_status));
  const cur = invs(inv.data);
  const wa = (msg) => `https://wa.me/${ord.customer_phone.replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`;
  box.innerHTML = `<div class="detail-in">
    <div class="d-head"><button class="icon-btn only-m" data-back aria-label="Back to orders"><i class="ph ph-arrow-left"></i></button>
      <div><p class="muted sm">${dt(ord.created_at)} · ${fulfilChip(ord.fulfilment)}</p><h2 class="h4">${esc(ord.order_number)}</h2></div>${statusChip(ord.status, ord.fulfilment)}</div>
    <ol class="progress">${steps.map((s) => `<li class="${reached.has(s) ? "done" : ""}${ord.status === s ? " now" : ""}" style="--c:${STATUS[s].c}"><i class="ph ${STATUS[s].icon}"></i><span>${statusLabel(s, ord.fulfilment)}</span></li>`).join("")}</ol>
    ${ord.status === "ON_HOLD" ? `<div class="note warn"><i class="ph ph-pause-circle"></i>On hold. Resume to continue from ${statusLabel(ord.hold_from, ord.fulfilment)}.</div>` : ""}
    ${!closed ? `<div class="d-actions">${nx ? `<button class="btn primary" data-act="${nx}"><i class="ph ${STATUS[nx].icon}"></i>${esc(actionLabel(nx, ord))}</button>` : ""}
      ${ord.status !== "ON_HOLD" ? `<button class="btn ghost" data-act="ON_HOLD"><i class="ph ph-pause"></i>Hold</button>` : ""}
      <button class="btn ghost danger-t" data-act="CANCELLED"><i class="ph ph-x"></i>Cancel</button></div>` : ""}
    <section class="d-card"><h3>Customer</h3>
      <p class="big">${esc(ord.customer_name)}</p>
      <p><a href="tel:${esc(ord.customer_phone)}">${esc(phoneFmt(ord.customer_phone))}</a> · <a href="${wa("Hi " + ord.customer_name.split(" ")[0] + ", ")}" target="_blank" rel="noopener">WhatsApp</a>${ord.customer_email ? ` · <a href="mailto:${esc(ord.customer_email)}">${esc(ord.customer_email)}</a>` : ""}</p>
      ${ord.fulfilment === "DELIVERY" ? `<p><i class="ph ph-map-pin"></i> ${esc([a.line1, a.area, a.city, a.pincode].filter(Boolean).join(", "))}</p>${a.landmark ? `<p class="muted">Landmark: ${esc(a.landmark)}</p>` : ""}
        <a class="btn ghost xs" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([a.line1, a.area, a.city, a.pincode].filter(Boolean).join(", "))}"><i class="ph ph-navigation-arrow"></i>Open in Maps</a>` : `<p><i class="ph ph-storefront"></i> Pickup ${ord.scheduled_for ? "at " + dt(ord.scheduled_for) : "as soon as possible"}</p>`}
      ${ord.fulfilment === "DELIVERY" ? `<p class="muted"><i class="ph ph-clock"></i> ${ord.scheduled_for ? "Deliver at " + dt(ord.scheduled_for) : "Deliver as soon as possible"}</p>` : ""}
      ${ord.instructions ? `<div class="note"><i class="ph ph-note"></i>${esc(ord.instructions)}</div>` : ""}
      <div class="loy"><span>Loyalty</span>${stamps(la.data?.cycle_stamps || 0, S.reward_threshold || 7)}<b>${la.data?.cycle_stamps || 0}/${S.reward_threshold || 7}</b>
        <a class="link" href="#/customers/${ord.customer_id}">Customer profile</a></div>
      ${(rw.data || []).length && !closed && !ord.reward_id ? `<div class="note ok"><i class="ph ph-gift"></i><span>${rw.data.length} free beverage reward${rw.data.length > 1 ? "s" : ""} available.</span><button class="btn xs primary" data-redeem="${rw.data[0].id}">Apply to this order</button></div>` : ""}
      ${ord.reward_id ? `<div class="note ok"><i class="ph ph-gift"></i>Free beverage reward applied (${money(ord.discount)}).</div>` : ""}
    </section>
    <section class="d-card"><h3>Items</h3>
      <ul class="items">${(items.data || []).map((i) => `<li><span class="q">${i.quantity}×</span><div><b>${esc(i.product_name)}</b>${(i.addons || []).length || i.sweetness ? `<p class="muted sm">${esc([...(i.addons || []).map((x) => "+ " + x.name), i.sweetness].filter(Boolean).join(" · "))}</p>` : ""}<p class="muted sm">${money(i.unit_price)} each</p></div><b>${money(i.line_total)}</b></li>`).join("")}</ul>
      <dl class="sum"><div><dt>Subtotal</dt><dd>${money(ord.subtotal)}</dd></div>${Number(ord.discount) ? `<div><dt>Reward discount</dt><dd>− ${money(ord.discount)}</dd></div>` : ""}
        ${ord.fulfilment === "DELIVERY" ? `<div><dt>Delivery</dt><dd>${Number(ord.delivery_fee) ? money(ord.delivery_fee) : "Free"}</dd></div>` : ""}
        ${Number(ord.tax_amount) ? `<div><dt>${esc(S.tax_label || "Tax")}${ord.tax_inclusive ? " (included)" : ""}</dt><dd>${money(ord.tax_amount)}</dd></div>` : ""}
        <div class="tot"><dt>Total</dt><dd>${money(ord.total)}</dd></div></dl>
    </section>
    <section class="d-card"><h3>Payment</h3>
      <div class="row-b"><span>${payMethod(ord.payment_method, ord.fulfilment)}</span>${payChip(ord.payment_status)}</div>
      <label class="field sm"><span>Transaction reference (UPI UTR)</span><input data-ref value="${esc(pay.data?.reference || "")}" placeholder="Optional"></label>
      <div class="btn-row">${ord.payment_status !== "PAID" ? `<button class="btn primary sm" data-pay="PAID"><i class="ph ph-check"></i>Mark paid</button>` : ""}
        ${ord.payment_status === "PENDING" ? `<button class="btn ghost sm" data-pay="FAILED">Mark failed</button>` : ""}
        ${ord.payment_status === "PAID" ? `<button class="btn ghost sm" data-pay="REFUNDED">Mark refunded</button>` : ""}
        <button class="btn ghost sm" data-pay="SAVE_REF">Save reference</button></div>
      ${pay.data?.verified_at ? `<p class="muted sm">Verified ${dt(pay.data.verified_at)}</p>` : ""}
    </section>
    <section class="d-card"><h3>Invoice</h3>
      ${cur ? `<div class="row-b"><span><b>${esc(cur.invoice_number)}</b> <span class="muted sm">${dt(cur.issued_at)}${cur.version > 1 ? " · revised" : ""}</span></span>
        <span class="btn-row"><button class="btn ghost sm" data-inv-open="${esc(cur.storage_path || "")}"${cur.storage_path ? "" : " disabled"}><i class="ph ph-file-pdf"></i>Open</button><button class="btn ghost sm" data-inv-re><i class="ph ph-arrows-clockwise"></i>Reissue</button></span></div>`
        : `<p class="muted">No invoice yet.</p><button class="btn primary sm" data-inv-new><i class="ph ph-file-plus"></i>Generate invoice</button>`}
      ${(inv.data || []).length > 1 ? `<p class="muted sm">${inv.data.length - 1} earlier version${inv.data.length > 2 ? "s" : ""} kept for records.</p>` : ""}
    </section>
    <section class="d-card"><h3>Customer messages</h3>
      ${(notes.data || []).length ? `<ul class="msgs">${notes.data.map((n) => `<li><div><b>${esc(n.type.replace(/_/g, " ").toLowerCase())}</b> <span class="mchip ${n.status.toLowerCase()}">${esc(n.status === "SKIPPED" ? "Not sent" : n.status.toLowerCase())}</span><p class="muted sm">${esc(n.message)}</p></div>
        ${n.status !== "SENT" ? `<a class="btn ghost xs" target="_blank" rel="noopener" href="${wa(n.message)}" data-manual="${n.id}"><i class="ph ph-whatsapp-logo"></i>Send</a>` : `<span class="muted sm">${dt(n.sent_at)}</span>`}</li>`).join("")}</ul>` : `<p class="muted">No messages yet.</p>`}
      <p class="muted sm">Messages go out automatically when WhatsApp Business is connected. Until then, tap Send to open WhatsApp with the message ready.</p>
    </section>
    <section class="d-card"><h3>Timeline</h3><ul class="tl">${(hist.data || []).map((h) => `<li style="--c:${STATUS[h.to_status].c}"><b>${statusLabel(h.to_status, ord.fulfilment)}</b><span class="muted sm">${dt(h.created_at)}${h.changed_by_email ? " · " + esc(h.changed_by_email) : " · Website"}</span>${h.note ? `<p class="sm">${esc(h.note)}</p>` : ""}</li>`).join("")}</ul></section>
    <p class="muted sm">Tracking link: <a href="${esc((S.website_url || "").replace(/\/$/, ""))}/track.html?t=${esc(ord.tracking_token)}" target="_blank" rel="noopener">open customer view</a>${ord.tracking_revoked_at ? " (closed)" : ""}</p>
  </div>`;

  box.onclick = async (e) => {
    const t = e.target.closest("button, a"); if (!t) return;
    if (t.matches("[data-back]")) { root.querySelector(".orders-layout").classList.remove("has-detail"); sel = null; history.replaceState(null, "", "#/orders"); return; }
    if (t.dataset.act) return changeStatus(ord, t.dataset.act, t);
    if (t.dataset.pay) {
      const ref = $("[data-ref]", box).value.trim();
      if (t.dataset.pay === "REFUNDED" && !(await dialog({ title: "Mark payment as refunded?", body: "<p>If this order earned a loyalty stamp, it will be reversed.</p>", confirm: "Mark refunded", danger: true }))) return;
      const status = t.dataset.pay === "SAVE_REF" ? ord.payment_status : t.dataset.pay;
      return busy(t, async () => { const { error } = await sb.rpc("set_payment_status", { p_order: ord.id, p_status: status, p_reference: ref || null }); if (error) return toast(friendlyError(error), "err"); toast(t.dataset.pay === "SAVE_REF" ? "Reference saved" : "Payment " + PAY[status].label.toLowerCase()); load(true); });
    }
    if (t.dataset.redeem) {
      if (!(await dialog({ title: "Apply free beverage?", body: "<p>The highest priced beverage in this order becomes free (add ons are still charged). The invoice is reissued.</p>", confirm: "Apply reward" }))) return;
      return busy(t, async () => { const { error } = await sb.rpc("redeem_reward", { p_reward: t.dataset.redeem, p_order: ord.id }); if (error) return toast(friendlyError(error), "err");
        toast("Reward applied"); await callFn("order-invoice", { order_id: ord.id, reissue: true, reason: "Loyalty reward applied" }).catch(() => {}); openDetail(ord.id, true); });
    }
    if (t.dataset.invOpen !== undefined && t.dataset.invOpen) { const w = window.open("about:blank"); const { data, error } = await sb.storage.from("invoices").createSignedUrl(t.dataset.invOpen, 300); if (error) { w.close(); return toast(error.message, "err"); } w.location = data.signedUrl; return; }
    if (t.matches("[data-inv-new]")) return busy(t, async () => { try { await callFn("order-invoice", { order_id: ord.id }); toast("Invoice generated"); openDetail(ord.id, true); } catch (err) { toast(err.message, "err"); } });
    if (t.matches("[data-inv-re]")) {
      const reason = await dialog({ title: "Reissue invoice", body: "<p>A corrected version is created. The earlier version is kept for your records.</p>", input: { label: "Reason", placeholder: "For example: customer name corrected" }, confirm: "Reissue" });
      if (reason === null) return;
      return busy(t, async () => { try { await callFn("order-invoice", { order_id: ord.id, reissue: true, reason }); toast("Invoice reissued"); openDetail(ord.id, true); } catch (err) { toast(err.message, "err"); } });
    }
    if (t.dataset.manual) { sb.rpc("mark_notification_manual", { p_id: t.dataset.manual }).then(() => setTimeout(() => openDetail(ord.id, true), 800)); }
  };
}
const invs = (rows) => (rows || []).find((r) => r.is_current);
