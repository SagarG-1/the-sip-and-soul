// Shared helpers, colour coding, dialogs and lightweight SVG charts for the CRM.
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const money0 = (n) => "₹" + Math.round(Number(n || 0)).toLocaleString("en-IN");
const TZ = "Asia/Kolkata";
export const dt = (iso, o = {}) => iso ? new Intl.DateTimeFormat("en-IN", { timeZone: TZ, day: "2-digit", month: "short", hour: "numeric", minute: "2-digit", hour12: true, ...o }).format(new Date(iso)) : "";
export const dOnly = (iso) => iso ? new Intl.DateTimeFormat("en-IN", { timeZone: TZ, day: "2-digit", month: "short", year: "numeric" }).format(new Date(iso)) : "";
export const ago = (iso) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now"; if (s < 3600) return Math.floor(s / 60) + " min ago"; if (s < 86400) return Math.floor(s / 3600) + " h ago";
  return dOnly(iso);
};
export const phoneFmt = (p) => String(p || "").replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

// ---------- colour coding ----------
export const STATUS = {
  NEW: { label: "New", c: "#F28C28", bg: "#FDEEDD", icon: "ph-sparkle" },
  CONFIRMED: { label: "Confirmed", c: "#2F6FDB", bg: "#E3ECFB", icon: "ph-check" },
  PREPARING: { label: "Preparing", c: "#B7791F", bg: "#FBF1DC", icon: "ph-cooking-pot" },
  PACKED: { label: "Packed", c: "#7C5CD6", bg: "#EEE9FB", icon: "ph-package" },
  OUT_FOR_DELIVERY: { label: "Out for delivery", c: "#0E8FA3", bg: "#DFF3F6", icon: "ph-moped" },
  DELIVERED: { label: "Delivered", c: "#1E9E61", bg: "#E1F4EA", icon: "ph-check-circle" },
  CANCELLED: { label: "Cancelled", c: "#D64545", bg: "#FBE4E4", icon: "ph-x-circle" },
  ON_HOLD: { label: "On hold", c: "#6B7280", bg: "#ECEDEF", icon: "ph-pause-circle" },
};
export const PAY = {
  PENDING: { label: "Pending", c: "#B7791F", bg: "#FBF1DC" }, PAID: { label: "Paid", c: "#1E9E61", bg: "#E1F4EA" },
  FAILED: { label: "Failed", c: "#D64545", bg: "#FBE4E4" }, REFUNDED: { label: "Refunded", c: "#6B7280", bg: "#ECEDEF" },
};
export const AVAIL = {
  AVAILABLE: { label: "Available", c: "#1E9E61", bg: "#E1F4EA" }, OUT_OF_STOCK: { label: "Out of stock", c: "#D64545", bg: "#FBE4E4" },
  TEMP_UNAVAILABLE: { label: "Paused", c: "#B7791F", bg: "#FBF1DC" }, SCHEDULED: { label: "Scheduled", c: "#2F6FDB", bg: "#E3ECFB" },
};
export const statusLabel = (s, f) => f === "PICKUP" && s === "PACKED" ? "Ready for pickup" : f === "PICKUP" && s === "DELIVERED" ? "Picked up" : STATUS[s]?.label || s;
export const chip = (meta, text, icon) => `<span class="chip" style="--c:${meta.c};--bg:${meta.bg}">${icon ? `<i class="ph ${icon}"></i>` : `<i class="dot"></i>`}${esc(text ?? meta.label)}</span>`;
export const statusChip = (s, f) => chip(STATUS[s] || STATUS.NEW, statusLabel(s, f), STATUS[s]?.icon);
export const payChip = (s) => chip(PAY[s] || PAY.PENDING);
export const availChip = (s) => chip(AVAIL[s] || AVAIL.AVAILABLE);
export const fulfilChip = (f) => f === "PICKUP" ? `<span class="chip plain"><i class="ph ph-storefront"></i>Pickup</span>` : `<span class="chip plain"><i class="ph ph-moped"></i>Delivery</span>`;
export const payMethod = (m, f) => m === "UPI" ? "UPI" : f === "PICKUP" ? "Cash at pickup" : "Cash on delivery";

// ---------- toasts ----------
export function toast(msg, kind = "ok") {
  let box = $(".toasts"); if (!box) { box = document.createElement("div"); box.className = "toasts"; box.setAttribute("aria-live", "polite"); document.body.appendChild(box); }
  const t = document.createElement("div"); t.className = "toast " + kind;
  t.innerHTML = `<i class="ph ${kind === "err" ? "ph-warning-circle" : kind === "info" ? "ph-bell-ringing" : "ph-check-circle"}"></i><span>${esc(msg)}</span>`;
  box.appendChild(t); requestAnimationFrame(() => t.classList.add("show"));
  setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 400); }, kind === "err" ? 6000 : 3200);
}
export function friendlyError(e) {
  const m = String(e?.message || e || "");
  const map = {
    NOT_AUTHORISED: "Your account is not allowed to do this.", ALREADY_IN_STATUS: "The order is already in that status.",
    REWARD_NOT_AVAILABLE: "This reward was already used.", ORDER_HAS_REWARD: "This order already has a reward applied.",
    NO_BEVERAGE_IN_ORDER: "The order has no beverage to make free.", ORDER_CLOSED: "This order is already closed.",
    REWARD_CUSTOMER_MISMATCH: "The reward belongs to a different customer.",
  };
  if (m.startsWith("INVALID_TRANSITION")) return "That step is not allowed from the current status. Refresh and try again.";
  for (const k in map) if (m.includes(k)) return map[k];
  return m || "Something went wrong. Please try again.";
}

// ---------- modal dialogs ----------
export function dialog({ title, body = "", confirm = "Confirm", cancel = "Cancel", danger = false, input = null, wide = false }) {
  return new Promise((resolve) => {
    const wrap = document.createElement("div"); wrap.className = "modal-wrap";
    wrap.innerHTML = `<div class="modal${wide ? " wide" : ""}" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><h2 id="dlg-t" class="h5">${esc(title)}</h2>
      <div class="modal-body">${body}${input ? `<label class="field"><span>${esc(input.label)}</span>${input.textarea ? `<textarea name="dlg-in" rows="3" placeholder="${esc(input.placeholder || "")}">${esc(input.value || "")}</textarea>` : `<input name="dlg-in" type="${input.type || "text"}" value="${esc(input.value || "")}" placeholder="${esc(input.placeholder || "")}">`}</label>` : ""}</div>
      <div class="modal-actions"><button type="button" class="btn ghost" data-x>${esc(cancel)}</button><button type="button" class="btn ${danger ? "danger" : "primary"}" data-ok>${esc(confirm)}</button></div></div>`;
    document.body.appendChild(wrap); requestAnimationFrame(() => wrap.classList.add("show"));
    const inp = $("[name=dlg-in]", wrap); (inp || $("[data-ok]", wrap)).focus();
    const close = (v) => { wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 250); document.removeEventListener("keydown", key); resolve(v); };
    const key = (e) => { if (e.key === "Escape") close(null); if (e.key === "Enter" && !(inp && inp.tagName === "TEXTAREA")) close(inp ? inp.value : true); };
    document.addEventListener("keydown", key);
    wrap.addEventListener("click", (e) => { if (e.target === wrap || e.target.closest("[data-x]")) close(null); if (e.target.closest("[data-ok]")) close(inp ? inp.value : true); });
  });
}

// ---------- side panel (editor drawers) ----------
export function panel(title, html, { onMount, width = 560 } = {}) {
  const wrap = document.createElement("div"); wrap.className = "panel-wrap";
  wrap.innerHTML = `<aside class="side-panel" style="--w:${width}px" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2 class="h5">${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Close"><i class="ph ph-x"></i></button></header><div class="panel-body">${html}</div></aside>`;
  document.body.appendChild(wrap); requestAnimationFrame(() => wrap.classList.add("show"));
  const close = () => { wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 350); document.removeEventListener("keydown", key); };
  const key = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", key);
  wrap.addEventListener("click", (e) => { if (e.target === wrap || e.target.closest("[data-close]")) close(); });
  onMount && onMount($(".side-panel", wrap), close);
  return close;
}

// ---------- busy button helper (prevents duplicate actions) ----------
export async function busy(btn, fn) {
  if (btn?.dataset.busy) return; if (btn) { btn.dataset.busy = "1"; btn.disabled = true; btn.classList.add("loading"); }
  try { return await fn(); } finally { if (btn) { delete btn.dataset.busy; btn.disabled = false; btn.classList.remove("loading"); } }
}

// ---------- charts (SVG, interactive tooltips) ----------
let tipEl;
function tip(html, x, y) {
  if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "chart-tip"; document.body.appendChild(tipEl); }
  if (!html) { tipEl.classList.remove("show"); return; }
  tipEl.innerHTML = html; tipEl.style.left = x + "px"; tipEl.style.top = y + "px"; tipEl.classList.add("show");
}
export function bindTips(root) {
  root.addEventListener("pointermove", (e) => { const t = e.target.closest("[data-tip]"); if (t) tip(t.dataset.tip, e.clientX, e.clientY); else tip(null); });
  root.addEventListener("pointerleave", () => tip(null));
}
export function barLine(series, { height = 220, onPick } = {}) {
  // bars = revenue, line = orders
  if (!series.length) return `<div class="empty-chart">No sales in this period yet</div>`;
  const W = Math.max(series.length * 28, 320), H = height, P = 28;
  const maxR = Math.max(...series.map((s) => s.revenue), 1), maxO = Math.max(...series.map((s) => s.orders), 1);
  const bw = (W - P * 2) / series.length;
  const bars = series.map((s, i) => {
    const h = (s.revenue / maxR) * (H - P * 2), x = P + i * bw + bw * 0.18, y = H - P - h;
    const lbl = new Date(s.day + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
    return `<g class="bar-g" data-day="${s.day}" data-tip="<b>${lbl}</b><br>${money0(s.revenue)} revenue<br>${s.orders} orders"${onPick ? ' role="button" tabindex="0"' : ""}>
      <rect class="hit" x="${P + i * bw}" y="${P}" width="${bw}" height="${H - P * 2}" fill="transparent"/>
      <rect class="bar" x="${x}" y="${y}" width="${bw * 0.64}" height="${Math.max(h, 1)}" rx="4" style="--i:${i}"/>
      ${series.length <= 16 || i % Math.ceil(series.length / 10) === 0 ? `<text x="${x + bw * 0.32}" y="${H - 8}" text-anchor="middle" class="axis">${lbl}</text>` : ""}</g>`;
  }).join("");
  const pts = series.map((s, i) => `${P + i * bw + bw / 2},${H - P - (s.orders / maxO) * (H - P * 2)}`).join(" ");
  return `<div class="chart-scroll"><svg class="chart" viewBox="0 0 ${W} ${H}" style="min-width:${Math.min(W, 640)}px;width:100%;height:auto">
    ${[0.25, 0.5, 0.75, 1].map((f) => `<line x1="${P}" x2="${W - P}" y1="${H - P - f * (H - P * 2)}" y2="${H - P - f * (H - P * 2)}" class="grid"/>`).join("")}
    ${bars}<polyline points="${pts}" class="line"/>${series.map((s, i) => `<circle cx="${P + i * bw + bw / 2}" cy="${H - P - (s.orders / maxO) * (H - P * 2)}" r="3" class="pt"/>`).join("")}
  </svg></div><div class="legend"><span><i style="background:var(--emerald)"></i>Revenue</span><span><i style="background:var(--tangerine)"></i>Orders</span></div>`;
}
export function donut(parts, { size = 150, center = "" } = {}) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  if (!total) return `<div class="empty-chart">Nothing to show yet</div>`;
  const r = 54, C = 2 * Math.PI * r; let off = 0;
  const segs = parts.filter((p) => p.value > 0).map((p) => {
    const len = (p.value / total) * C, s = `<circle r="${r}" cx="70" cy="70" fill="none" stroke="${p.color}" stroke-width="18" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" data-tip="<b>${esc(p.label)}</b><br>${p.display ?? p.value} (${Math.round((p.value / total) * 100)}%)" class="seg"/>`;
    off += len; return s;
  }).join("");
  return `<div class="donut"><svg viewBox="0 0 140 140" width="${size}" height="${size}" style="transform:rotate(-90deg)">${segs}</svg><div class="donut-c">${center}</div></div>
    <ul class="donut-legend">${parts.map((p) => `<li><i style="background:${p.color}"></i>${esc(p.label)}<b>${p.display ?? p.value}</b></li>`).join("")}</ul>`;
}
export function hbars(rows, { value = "qty", label = "name", fmt = (v) => v, color = "var(--emerald)" } = {}) {
  if (!rows.length) return `<div class="empty-chart">No data yet</div>`;
  const max = Math.max(...rows.map((r) => Number(r[value])), 1);
  return `<ul class="hbars">${rows.map((r, i) => `<li data-tip="<b>${esc(r[label])}</b><br>${fmt(r[value])}"><span class="hb-l">${esc(r[label])}</span><span class="hb-t"><span class="hb-f" style="--w:${(Number(r[value]) / max) * 100}%;--i:${i};background:${color}"></span></span><b>${fmt(r[value])}</b></li>`).join("")}</ul>`;
}
export function hours(rows) {
  const by = Object.fromEntries(rows.map((r) => [r.hour, r.orders])), max = Math.max(1, ...rows.map((r) => r.orders));
  let out = ""; for (let h = 8; h <= 22; h++) { const v = by[h] || 0; out += `<div class="hr" data-tip="<b>${h % 12 || 12} ${h < 12 ? "AM" : "PM"}</b><br>${v} orders" style="--a:${0.08 + (v / max) * 0.92}"><span>${h % 12 || 12}${h < 12 ? "a" : "p"}</span></div>`; }
  return `<div class="hours">${out}</div>`;
}
export function stamps(have, thr) { let s = ""; for (let i = 0; i < thr; i++) s += `<i class="${i < have ? "on" : ""}"></i>`; return `<span class="stamps" aria-label="${have} of ${thr} stamps">${s}</span>`; }
export function csv(rows, name) {
  if (!rows.length) { toast("Nothing to export for this period", "info"); return; }
  const cols = Object.keys(rows[0]);
  const q = (v) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const blob = new Blob(["\ufeff" + [cols.join(","), ...rows.map((r) => cols.map((c) => q(r[c])).join(","))].join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export const skeleton = (n = 4, h = 64) => `<div class="skel-list">${Array.from({ length: n }, () => `<div class="skel" style="height:${h}px"></div>`).join("")}</div>`;
export function range(preset) {
  const now = new Date();
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now); // YYYY-MM-DD in IST
  const startOf = (ds) => new Date(ds + "T00:00:00+05:30");
  const today = startOf(p), day = 86400000;
  if (preset === "today") return { from: today, to: new Date(+today + day), label: "Today" };
  if (preset === "yesterday") return { from: new Date(+today - day), to: today, label: "Yesterday" };
  if (preset === "7d") return { from: new Date(+today - 6 * day), to: new Date(+today + day), label: "Last 7 days" };
  if (preset === "30d") return { from: new Date(+today - 29 * day), to: new Date(+today + day), label: "Last 30 days" };
  if (preset === "month") return { from: startOf(p.slice(0, 8) + "01"), to: new Date(+today + day), label: "This month" };
  if (preset === "90d") return { from: new Date(+today - 89 * day), to: new Date(+today + day), label: "Last 90 days" };
  return { from: new Date(+today - 6 * day), to: new Date(+today + day), label: "Last 7 days" };
}
export function chime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)(), t = ctx.currentTime;
    [660, 880].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.type = "sine";
      g.gain.setValueAtTime(0.0001, t + i * 0.18); g.gain.exponentialRampToValueAtTime(0.18, t + i * 0.18 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.18 + 0.35);
      o.connect(g).connect(ctx.destination); o.start(t + i * 0.18); o.stop(t + i * 0.18 + 0.4); });
  } catch (e) {}
}
