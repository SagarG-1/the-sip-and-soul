// Customers: list with spend and loyalty, profile with history, addresses, stamps ledger and rewards.
import { sb, loadSettings } from "./app.js";
import { $, $$, esc, money, money0, dt, dOnly, phoneFmt, statusChip, stamps, toast, dialog, busy, skeleton, friendlyError } from "./ui.js";

let root, rows = [], f = { q: "", repeat: false, sort: "recent" }, S;
export async function mount(el, { id, params }) {
  root = el; S = await loadSettings(); if (params.repeat) f.repeat = true;
  if (id) return profile(id);
  el.innerHTML = `<div class="page-head"><div><h1 class="h3">Customers</h1><p class="muted" data-sub></p></div></div>
    <div class="filters"><label class="search-in"><i class="ph ph-magnifying-glass"></i><input data-q placeholder="Name or phone" aria-label="Search customers"></label>
      <label class="check pill"><input type="checkbox" data-rep ${f.repeat ? "checked" : ""}><span>Repeat customers only</span></label>
      <select data-sort aria-label="Sort"><option value="recent">Last order</option><option value="spend">Total spend</option><option value="orders">Most orders</option><option value="stamps">Most stamps</option></select></div>
    <div data-list>${skeleton(6, 64)}</div>`;
  el.addEventListener("input", (e) => { if (e.target.matches("[data-q]")) { f.q = e.target.value; render(); } });
  el.addEventListener("change", (e) => { if (e.target.matches("[data-rep]")) { f.repeat = e.target.checked; render(); } if (e.target.matches("[data-sort]")) { f.sort = e.target.value; render(); } });
  const { data, error } = await sb.from("customers").select("id,name,phone,email,created_at,loyalty_accounts(cycle_stamps,total_stamps),rewards(status),orders(total,status,created_at)").order("created_at", { ascending: false }).limit(1000);
  if (error) { $("[data-list]", el).innerHTML = `<p>${esc(error.message)}</p>`; return; }
  rows = data.map((c) => {
    const ok = (c.orders || []).filter((o) => o.status !== "CANCELLED");
    return { ...c, n: ok.length, spend: ok.reduce((s, o) => s + Number(o.total), 0), last: ok.map((o) => o.created_at).sort().pop() || null,
      stamps: c.loyalty_accounts?.cycle_stamps ?? c.loyalty_accounts?.[0]?.cycle_stamps ?? 0, rewards: (c.rewards || []).filter((r) => r.status === "AVAILABLE").length };
  });
  render();
}
function render() {
  const q = f.q.toLowerCase().replace(/\s/g, "");
  let list = rows.filter((c) => (!f.repeat || c.n >= 2) && (!q || (c.name.toLowerCase().replace(/\s/g, "") + c.phone).includes(q)));
  const key = { recent: (c) => c.last || c.created_at, spend: (c) => c.spend, orders: (c) => c.n, stamps: (c) => c.stamps }[f.sort];
  list.sort((a, b) => (key(b) > key(a) ? 1 : key(b) < key(a) ? -1 : 0));
  $("[data-sub]", root).textContent = `${rows.length} customers · ${rows.filter((c) => c.n >= 2).length} repeat`;
  const thr = S.reward_threshold || 7;
  $("[data-list]", root).innerHTML = list.length ? `<div class="table-cards">
    <div class="tc-head"><span>Customer</span><span>Orders</span><span>Spend</span><span>Last order</span><span>Loyalty</span></div>
    ${list.map((c) => `<a class="tc-row" href="#/customers/${c.id}"><span><b>${esc(c.name)}</b><span class="muted sm">${esc(phoneFmt(c.phone))}</span></span>
      <span data-l="Orders">${c.n}${c.n >= 2 ? ' <span class="chip plain sm">Repeat</span>' : ""}</span><span data-l="Spend">${money0(c.spend)}</span><span data-l="Last order" class="muted">${c.last ? dOnly(c.last) : "None"}</span>
      <span data-l="Loyalty">${stamps(c.stamps, thr)} ${c.rewards ? `<span class="chip" style="--c:#A4540C;--bg:#FDEEDD"><i class="ph ph-gift"></i>${c.rewards}</span>` : ""}</span></a>`).join("")}</div>`
    : `<div class="empty-state"><i class="ph ph-users-three"></i><h2 class="h6">No customers found</h2><p class="muted">Customers are created automatically with their first order.</p></div>`;
}

async function profile(id) {
  root.innerHTML = skeleton(4, 120);
  const [c, la, tx, rw, od, ad] = await Promise.all([
    sb.from("customers").select("*").eq("id", id).single(), sb.from("loyalty_accounts").select("*").eq("customer_id", id).maybeSingle(),
    sb.from("loyalty_transactions").select("*, orders(order_number)").eq("customer_id", id).order("created_at", { ascending: false }),
    sb.from("rewards").select("*, orders:redeemed_order_id(order_number)").eq("customer_id", id).order("generated_at", { ascending: false }),
    sb.from("orders").select("id,order_number,created_at,total,status,fulfilment,payment_status").eq("customer_id", id).order("created_at", { ascending: false }),
    sb.from("customer_addresses").select("*").eq("customer_id", id).order("last_used_at", { ascending: false }),
  ]);
  if (c.error) { root.innerHTML = `<p>${esc(c.error.message)}</p>`; return; }
  const cu = c.data, L = la.data || { cycle_stamps: 0, total_stamps: 0, welcome_stamps: 0, earned_stamps: 0, rewards_generated: 0, rewards_redeemed: 0 }, thr = S.reward_threshold || 7;
  const ok = (od.data || []).filter((o) => o.status !== "CANCELLED"), spend = ok.reduce((s, o) => s + Number(o.total), 0);
  const avail = (rw.data || []).filter((r) => r.status === "AVAILABLE");
  root.innerHTML = `<div class="page-head"><div><a class="link sm" href="#/customers"><i class="ph ph-arrow-left"></i> Customers</a><h1 class="h3">${esc(cu.name)}</h1>
      <p class="muted"><a href="tel:${esc(cu.phone)}">${esc(phoneFmt(cu.phone))}</a> · <a href="https://wa.me/${cu.phone.replace(/\D/g, "")}" target="_blank" rel="noopener">WhatsApp</a>${cu.email ? " · " + esc(cu.email) : ""} · Customer since ${dOnly(cu.created_at)}</p></div>
      <button class="btn ghost" data-edit><i class="ph ph-pencil-simple"></i>Edit details</button></div>
    <section class="kpis">${[["Orders", ok.length, "ph-receipt"], ["Total spend", money0(spend), "ph-currency-inr"], ["Average order", money0(ok.length ? spend / ok.length : 0), "ph-chart-bar"], ["Rewards available", avail.length, "ph-gift"]].map(([l, v, i]) => `<div class="kpi"><span class="kpi-i"><i class="ph ${i}"></i></span><span class="muted sm">${l}</span><b class="kpi-v">${v}</b></div>`).join("")}</section>
    <div class="grid-2">
      <section class="card loyalty-card"><div class="card-h"><h2 class="h6">Loyalty card</h2><button class="btn ghost sm" data-adjust><i class="ph ph-plus-minus"></i>Adjust</button></div>
        <div class="big-stamps">${Array.from({ length: thr }, (_, i) => `<span class="${i < L.cycle_stamps ? "on" : ""}" style="--i:${i}"><i class="ph-fill ph-seal-check"></i></span>`).join("")}<span class="gift"><i class="ph-fill ph-gift"></i></span></div>
        <p><b>${L.cycle_stamps} of ${thr}</b> stamps toward the next free beverage.</p>
        <dl class="mini-dl"><div><dt>Lifetime stamps</dt><dd>${L.total_stamps}</dd></div><div><dt>Welcome</dt><dd>${L.welcome_stamps}</dd></div><div><dt>Earned</dt><dd>${L.earned_stamps}</dd></div><div><dt>Rewards generated</dt><dd>${L.rewards_generated}</dd></div><div><dt>Redeemed</dt><dd>${L.rewards_redeemed}</dd></div></dl>
        ${avail.map((r) => `<div class="note ok"><i class="ph ph-gift"></i><span>${esc(r.description)} · since ${dOnly(r.generated_at)}</span><button class="btn xs primary" data-redeem="${r.id}">Redeem now</button></div>`).join("")}</section>
      <section class="card"><div class="card-h"><h2 class="h6">Stamp history</h2></div>${(tx.data || []).length ? `<ul class="ledger">${tx.data.map((t) => `<li><span class="lg-n ${t.stamps < 0 ? "neg" : ""}">${t.stamps > 0 ? "+" : ""}${t.stamps}</span><span><b>${esc(t.type.replace("_", " ").toLowerCase())}</b><span class="muted sm">${esc(t.note || "")}${t.orders?.order_number ? " · " + esc(t.orders.order_number) : ""}</span></span><span class="muted sm">${dOnly(t.created_at)}</span></li>`).join("")}</ul>` : `<p class="muted">No stamps yet.</p>`}</section>
      <section class="card span-2"><div class="card-h"><h2 class="h6">Order history</h2></div>${(od.data || []).length ? `<div class="recent">${od.data.map((o) => `<a class="rec" href="#/orders/${o.id}"><b>${esc(o.order_number)}</b><span class="muted sm">${dt(o.created_at)}</span><span>${money(o.total)}</span>${statusChip(o.status, o.fulfilment)}</a>`).join("")}</div>` : `<p class="muted">No orders.</p>`}</section>
      <section class="card"><div class="card-h"><h2 class="h6">Delivery addresses</h2></div>${(ad.data || []).length ? `<ul class="plain-list">${ad.data.map((a) => `<li><i class="ph ph-map-pin"></i><span>${esc([a.line1, a.area, a.landmark && "Near " + a.landmark, a.city, a.pincode].filter(Boolean).join(", "))}<span class="muted sm"> · last used ${dOnly(a.last_used_at)}</span></span></li>`).join("")}</ul>` : `<p class="muted">Pickup orders only.</p>`}</section>
      <section class="card"><div class="card-h"><h2 class="h6">Rewards</h2></div>${(rw.data || []).length ? `<ul class="plain-list">${rw.data.map((r) => `<li><i class="ph ph-gift"></i><span>${esc(r.status.toLowerCase())} · ${dOnly(r.generated_at)}${r.redeemed_at ? " · redeemed " + dOnly(r.redeemed_at) + (r.orders?.order_number ? " on " + esc(r.orders.order_number) : "") : ""}</span></li>`).join("")}</ul>` : `<p class="muted">No rewards yet.</p>`}
        ${cu.notes ? `<div class="note"><i class="ph ph-note"></i>${esc(cu.notes)}</div>` : ""}</section>
    </div>`;
  root.onclick = async (e) => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.dataset.redeem) {
      if (!(await dialog({ title: "Redeem free beverage?", body: `<p>Use this for a walk in drink. To apply it to an open order, use the order screen instead.</p>`, confirm: "Redeem" }))) return;
      return busy(t, async () => { const { error } = await sb.rpc("redeem_reward", { p_reward: t.dataset.redeem, p_order: null }); if (error) return toast(friendlyError(error), "err"); toast("Reward redeemed"); profile(id); });
    }
    if (t.matches("[data-adjust]")) {
      const v = await dialog({ title: "Adjust stamps", body: "<p>Use a positive number to add stamps or a negative number to remove them. Rewards are generated automatically at " + thr + ".</p>", input: { label: "Stamps (for example 1 or -1)", type: "number", value: "1" }, confirm: "Next" });
      if (v === null) return; const n = parseInt(v, 10); if (!n || Math.abs(n) > 20) return toast("Enter a number between -20 and 20", "err");
      const note = await dialog({ title: "Reason", input: { label: "Why are you adjusting?", placeholder: "For example: missed stamp on a walk in order" }, confirm: "Save" }); if (note === null) return;
      const { error } = await sb.rpc("adjust_stamps", { p_customer: id, p_stamps: n, p_note: note || "Manual adjustment" }); if (error) return toast(friendlyError(error), "err"); toast("Stamps updated"); profile(id);
    }
    if (t.matches("[data-edit]")) {
      const v = await dialog({ title: "Edit customer", body: `<label class="field"><span>Name</span><input id="ce-n" value="${esc(cu.name)}"></label><label class="field"><span>Email</span><input id="ce-e" value="${esc(cu.email || "")}"></label><label class="field"><span>Private notes</span><textarea id="ce-x" rows="3">${esc(cu.notes || "")}</textarea></label><p class="muted sm">The phone number links the loyalty card, so it cannot be changed here.</p>`, confirm: "Save" });
      if (!v) return; const row = { name: $("#ce-n")?.value.trim() || cu.name, email: $("#ce-e")?.value.trim() || null, notes: $("#ce-x")?.value.trim() || null };
      const { error } = await sb.from("customers").update(row).eq("id", id); if (error) return toast(error.message, "err"); toast("Customer saved"); profile(id);
    }
  };
}
