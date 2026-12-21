// Reports: date ranges, revenue, payment and fulfilment mix, product performance, stockouts, loyalty, CSV export.
import { sb } from "./app.js";
import { $, $$, esc, money0, money, dt, range, barLine, donut, hbars, hours, bindTips, csv, skeleton, toast, friendlyError, payMethod, statusLabel } from "./ui.js";
let root, cur = { preset: "30d" };
export async function mount(el) {
  root = el;
  el.innerHTML = `<div class="page-head"><div><h1 class="h3">Reports</h1><p class="muted" data-lbl></p></div>
    <div class="btn-row"><button class="btn ghost" data-csv="orders"><i class="ph ph-download-simple"></i>Orders CSV</button><button class="btn ghost" data-csv="items"><i class="ph ph-download-simple"></i>Products CSV</button></div></div>
    <div class="filters"><div class="seg-toggle">${[["today", "Today"], ["7d", "7 days"], ["30d", "30 days"], ["month", "This month"], ["90d", "90 days"]].map(([k, l]) => `<button data-p="${k}" aria-selected="${k === cur.preset}">${l}</button>`).join("")}</div>
      <label class="field inline"><span>From</span><input type="date" data-from></label><label class="field inline"><span>To</span><input type="date" data-to></label><button class="btn ghost sm" data-apply>Apply</button></div>
    <div data-body>${skeleton(4, 160)}</div>`;
  bindTips(el);
  el.addEventListener("click", (e) => {
    const p = e.target.closest("[data-p]"); if (p) { cur = { preset: p.dataset.p }; $$("[data-p]", el).forEach((x) => x.setAttribute("aria-selected", x === p)); load(); }
    if (e.target.closest("[data-apply]")) { const a = $("[data-from]", el).value, b = $("[data-to]", el).value; if (!a || !b || a > b) return toast("Choose a valid date range", "err");
      cur = { from: new Date(a + "T00:00:00+05:30"), to: new Date(+new Date(b + "T00:00:00+05:30") + 86400000), label: a + " to " + b }; $$("[data-p]", el).forEach((x) => x.setAttribute("aria-selected", false)); load(); }
    const c = e.target.closest("[data-csv]"); if (c) exportCsv(c.dataset.csv);
  });
  load();
}
const rng = () => (cur.preset ? range(cur.preset) : cur);
async function load() {
  const r = rng(); $("[data-lbl]", root).textContent = r.label;
  const { data: d, error } = await sb.rpc("crm_dashboard", { p_from: r.from.toISOString(), p_to: r.to.toISOString() });
  if (error) { $("[data-body]", root).innerHTML = `<p>${esc(friendlyError(error))}</p>`; return; }
  const ful = d.fulfilment || {}, repeatRate = d.customers_total ? Math.round((d.repeat_customers / d.customers_total) * 100) : 0;
  $("[data-body]", root).innerHTML = `
  <section class="kpis">${[["Orders", d.orders], ["Revenue", money0(d.revenue)], ["Collected", money0(d.collected)], ["Average order", money0(d.avg_order)], ["Cancelled", d.cancelled], ["New customers", d.new_customers], ["Repeat rate", repeatRate + "%"], ["Rewards earned / redeemed", d.rewards_generated + " / " + d.rewards_redeemed]]
    .map(([l, v]) => `<div class="kpi"><span class="muted sm">${l}</span><b class="kpi-v">${v}</b></div>`).join("")}</section>
  <div class="grid-2">
    <section class="card span-2"><div class="card-h"><h2 class="h6">Revenue and orders by day</h2></div>${barLine(d.series || [], { height: 260 })}</section>
    <section class="card"><div class="card-h"><h2 class="h6">Payment methods</h2></div>${donut((d.payments || []).map((p) => ({ label: (p.method === "UPI" ? "UPI" : "Cash") + ` (${p.orders})`, value: Number(p.amount), display: money0(p.amount), color: p.method === "UPI" ? "#0F5C45" : "#F28C28" })), { center: `<b>${d.orders}</b><span>orders</span>` })}</section>
    <section class="card"><div class="card-h"><h2 class="h6">Pickup vs delivery</h2></div>${donut([{ label: "Pickup", value: ful.PICKUP || 0, color: "#7C5CD6" }, { label: "Delivery", value: ful.DELIVERY || 0, color: "#0E8FA3" }])}</section>
    <section class="card"><div class="card-h"><h2 class="h6">Best selling</h2></div>${hbars(d.top_products || [], { fmt: (v) => v + " sold" })}</section>
    <section class="card"><div class="card-h"><h2 class="h6">Least selling</h2></div>${hbars(d.least_products || [], { fmt: (v) => v + " sold", color: "var(--tangerine)" })}</section>
    <section class="card"><div class="card-h"><h2 class="h6">Orders by hour</h2></div>${hours(d.hours || [])}</section>
    <section class="card"><div class="card-h"><h2 class="h6">Out of stock events</h2></div>${hbars(d.stockouts || [], { value: "times", fmt: (v) => v + "×", color: "#D64545" })}<p class="muted sm">How often each item was marked out of stock in this period.</p></section>
  </div>`;
}
async function exportCsv(kind) {
  const r = rng();
  if (kind === "orders") {
    const { data, error } = await sb.from("orders").select("order_number,created_at,customer_name,customer_phone,fulfilment,status,payment_method,payment_status,subtotal,discount,delivery_fee,tax_amount,total").gte("created_at", r.from.toISOString()).lt("created_at", r.to.toISOString()).order("created_at");
    if (error) return toast(error.message, "err");
    csv(data.map((o) => ({ ...o, created_at: dt(o.created_at, { year: "numeric" }), status: statusLabel(o.status, o.fulfilment), payment_method: payMethod(o.payment_method, o.fulfilment) })), `sip-and-soul-orders-${r.from.toISOString().slice(0, 10)}.csv`);
  } else {
    const { data, error } = await sb.from("order_items").select("product_name,category_name,quantity,line_total,orders!inner(created_at,status)").gte("orders.created_at", r.from.toISOString()).lt("orders.created_at", r.to.toISOString()).neq("orders.status", "CANCELLED");
    if (error) return toast(error.message, "err");
    const agg = {}; data.forEach((i) => { const k = i.product_name; agg[k] = agg[k] || { product: k, category: i.category_name, quantity: 0, revenue: 0 }; agg[k].quantity += i.quantity; agg[k].revenue += Number(i.line_total); });
    csv(Object.values(agg).sort((a, b) => b.quantity - a.quantity), `sip-and-soul-products-${r.from.toISOString().slice(0, 10)}.csv`);
  }
}
