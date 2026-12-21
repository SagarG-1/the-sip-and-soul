// Dashboard: live pipeline, KPIs, sales chart, best sellers, busy hours, recent orders, business health.
import { sb, state } from "./app.js";
import { $, $$, esc, money, money0, dt, ago, STATUS, statusChip, payChip, payMethod, barLine, donut, hbars, hours, bindTips, range, skeleton, friendlyError } from "./ui.js";

let root, preset = localStorage.getItem("crm_dash_range") || "today", onChange, t;
export async function mount(el) {
  root = el;
  el.innerHTML = `<div class="page-head"><div><h1 class="h3">Good ${greet()}, ${esc((state.user.email || "").split("@")[0])}</h1><p class="muted">Here is how thé Sip &amp; Soul is doing.</p></div>
    <div class="seg-toggle" role="tablist" aria-label="Period">${[["today", "Today"], ["7d", "7 days"], ["30d", "30 days"], ["month", "This month"]].map(([k, l]) => `<button data-r="${k}" aria-selected="${k === preset}">${l}</button>`).join("")}</div></div>
    <div data-body>${skeleton(4, 120)}</div>`;
  el.addEventListener("click", (e) => { const b = e.target.closest("[data-r]"); if (b) { preset = b.dataset.r; localStorage.setItem("crm_dash_range", preset); $$("[data-r]", el).forEach((x) => x.setAttribute("aria-selected", x === b)); load(); } });
  bindTips(el);
  onChange = () => { clearTimeout(t); t = setTimeout(load, 600); };
  document.addEventListener("crm:orders-changed", onChange);
  load();
}
export function unmount() { document.removeEventListener("crm:orders-changed", onChange); }
const greet = () => { const h = +new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false }).format(new Date()); return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening"; };

async function load() {
  const r = range(preset);
  const { data: d, error } = await sb.rpc("crm_dashboard", { p_from: r.from.toISOString(), p_to: r.to.toISOString() });
  const body = $("[data-body]", root);
  if (error) { body.innerHTML = `<div class="empty-state"><i class="ph ph-warning-circle"></i><p>${esc(friendlyError(error))}</p></div>`; return; }
  const pipe = d.pipeline || {}, bs = d.by_status || {};
  const pipeline = ["NEW", "CONFIRMED", "PREPARING", "PACKED", "OUT_FOR_DELIVERY", "ON_HOLD"];
  const pendingPay = d.pending_payments || { count: 0, amount: 0 };
  const payParts = (d.payments || []).map((p) => ({ label: p.method === "UPI" ? "UPI" : "Cash", value: Number(p.amount), display: money0(p.amount), color: p.method === "UPI" ? "#0F5C45" : "#F28C28" }));
  const statusParts = Object.keys(STATUS).map((k) => ({ label: STATUS[k].label, value: bs[k] || 0, color: STATUS[k].c }));
  body.innerHTML = `
  <section class="pipeline" aria-label="Live order pipeline">${pipeline.map((s) => `<a class="pipe" href="#/orders?status=${s}" style="--c:${STATUS[s].c};--bg:${STATUS[s].bg}"><i class="ph ${STATUS[s].icon}"></i><span>${STATUS[s].label}</span><b>${pipe[s] || 0}</b></a>`).join("")}</section>
  <section class="kpis">
    ${kpi("Orders", d.orders, "ph-receipt", `${d.cancelled} cancelled`, "#/orders?status=ALL")}
    ${kpi("Revenue", money0(d.revenue), "ph-currency-inr", `${money0(d.collected)} collected`)}
    ${kpi("Average order", money0(d.avg_order), "ph-chart-bar")}
    ${kpi("Payments to verify", pendingPay.count, "ph-hourglass-medium", money0(pendingPay.amount) + " pending", "#/orders?status=ALL&pay=PENDING", pendingPay.count ? "warn" : "")}
  </section>
  <div class="grid-2">
    <section class="card span-2"><div class="card-h"><h2 class="h6">Sales, ${esc(range(preset).label.toLowerCase())}</h2><span class="muted sm">Tap a day to see its orders</span></div>${barLine(d.series || [], { onPick: true })}</section>
    <section class="card"><div class="card-h"><h2 class="h6">Order status</h2></div>${donut(statusParts, { center: `<b>${d.orders}</b><span>orders</span>` })}</section>
    <section class="card"><div class="card-h"><h2 class="h6">Payment mix</h2></div>${donut(payParts, { center: `<b>${money0(d.revenue)}</b><span>revenue</span>` })}</section>
    <section class="card"><div class="card-h"><h2 class="h6">Best sellers</h2><a class="link sm" href="#/reports">Reports</a></div>${hbars(d.top_products || [], { fmt: (v) => v + " sold" })}</section>
    <section class="card"><div class="card-h"><h2 class="h6">Busy hours</h2></div>${hours(d.hours || [])}<p class="muted sm">Darker means more orders. Plan prep and staff around the peaks.</p></section>
    <section class="card span-2"><div class="card-h"><h2 class="h6">Recent orders</h2><a class="link sm" href="#/orders">All orders</a></div>
      ${(d.recent || []).length ? `<div class="recent">${d.recent.map((o) => `<a class="rec" href="#/orders/${o.id}" style="--c:${STATUS[o.status].c}"><b>${esc(o.order_number)}</b><span>${esc(o.customer_name)}</span><span class="muted sm">${ago(o.created_at)}</span><span>${money(o.total)}</span><span class="sm">${payMethod(o.payment_method, o.fulfilment)}</span>${payChip(o.payment_status)}${statusChip(o.status, o.fulfilment)}</a>`).join("")}</div>` : `<div class="empty-chart">Orders from the website will appear here</div>`}</section>
    <section class="card span-2"><div class="card-h"><h2 class="h6">Business health</h2></div><div class="health">
      ${mini("Customers", d.customers_total, `${d.new_customers} new in period`, "#/customers")}
      ${mini("Repeat customers", d.repeat_customers, d.customers_total ? Math.round((d.repeat_customers / d.customers_total) * 100) + "% repeat rate" : "", "#/customers?repeat=1")}
      ${mini("Completed orders", d.completed_orders, "all time")}
      ${mini("Rewards available", d.rewards_available, "free beverages to redeem", "#/loyalty")}
      ${mini("Out of stock", d.out_of_stock, `${d.temp_unavailable} paused`, "#/menu?av=OUT_OF_STOCK", d.out_of_stock ? "bad" : "")}
      ${mini("Low stock", (d.low_stock || []).length, (d.low_stock || []).map((x) => x.name + " (" + x.quantity + ")").join(", ") || "inventory items are fine", "#/menu", (d.low_stock || []).length ? "warn" : "")}
    </div></section>
  </div>`;
  $$(".bar-g", body).forEach((g) => g.addEventListener("click", () => (location.hash = "#/orders?day=" + g.dataset.day)));
}
const kpi = (l, v, i, sub = "", href = "", tone = "") => `<${href ? `a href="${href}"` : "div"} class="kpi ${tone}"><span class="kpi-i"><i class="ph ${i}"></i></span><span class="muted sm">${l}</span><b class="kpi-v">${v}</b>${sub ? `<span class="sm muted">${esc(sub)}</span>` : ""}</${href ? "a" : "div"}>`;
const mini = (l, v, sub, href, tone = "") => `<${href ? `a href="${href}"` : "div"} class="mini ${tone}"><span class="muted sm">${l}</span><b>${v}</b><span class="sm muted">${esc(sub || "")}</span></${href ? "a" : "div"}>`;
