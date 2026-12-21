// Loyalty & rewards overview: programme stats, progress distribution, rewards to redeem, ledger.
import { sb, loadSettings } from "./app.js";
import { $, esc, dOnly, dt, phoneFmt, toast, dialog, busy, bindTips, skeleton, friendlyError } from "./ui.js";
export async function mount(el) {
  const S = await loadSettings(), thr = S.reward_threshold || 7;
  el.innerHTML = skeleton(4, 120);
  const [acc, rw, tx] = await Promise.all([
    sb.from("loyalty_accounts").select("cycle_stamps,total_stamps,rewards_generated,rewards_redeemed,customer_id"),
    sb.from("rewards").select("*, customers(name,phone)").order("generated_at", { ascending: false }).limit(300),
    sb.from("loyalty_transactions").select("*, customers(name), orders(order_number)").order("created_at", { ascending: false }).limit(60),
  ]);
  const A = acc.data || [], R = rw.data || [], avail = R.filter((r) => r.status === "AVAILABLE");
  const dist = Array.from({ length: thr }, (_, i) => A.filter((a) => a.cycle_stamps === i).length), max = Math.max(1, ...dist);
  el.innerHTML = `<div class="page-head"><div><h1 class="h3">Loyalty &amp; rewards</h1><p class="muted">${S.welcome_stamps} welcome stamps, ${S.stamps_per_order} per delivered order, free beverage at ${thr}. Change rules in Settings.</p></div><a class="btn ghost" href="#/settings"><i class="ph ph-gear-six"></i>Rules</a></div>
    <section class="kpis">${[["Members", A.length, "ph-users-three"], ["Stamps issued", A.reduce((s, a) => s + a.total_stamps, 0), "ph-seal-check"], ["Rewards earned", A.reduce((s, a) => s + a.rewards_generated, 0), "ph-gift"], ["Ready to redeem", avail.length, "ph-hand-heart"], ["Redeemed", A.reduce((s, a) => s + a.rewards_redeemed, 0), "ph-check-circle"]]
      .map(([l, v, i]) => `<div class="kpi"><span class="kpi-i"><i class="ph ${i}"></i></span><span class="muted sm">${l}</span><b class="kpi-v">${v}</b></div>`).join("")}</section>
    <div class="grid-2">
      <section class="card"><div class="card-h"><h2 class="h6">Where members are on their card</h2></div>
        <div class="dist">${dist.map((n, i) => `<div class="dcol" data-tip="<b>${n} members</b><br>with ${i} stamp${i === 1 ? "" : "s"}"><span class="dbar" style="--h:${(n / max) * 100}%;--i:${i}"></span><b>${n}</b><span class="muted sm">${i}</span></div>`).join("")}</div>
        <p class="muted sm">Members close to ${thr} are great candidates for a friendly reminder.</p></section>
      <section class="card"><div class="card-h"><h2 class="h6">Rewards ready to redeem</h2></div>
        ${avail.length ? `<ul class="plain-list">${avail.map((r) => `<li><i class="ph ph-gift" style="color:var(--tangerine)"></i><span><a href="#/customers/${r.customer_id}"><b>${esc(r.customers?.name || "")}</b></a> <span class="muted sm">${esc(phoneFmt(r.customers?.phone))} · since ${dOnly(r.generated_at)}</span></span><button class="btn xs primary" data-redeem="${r.id}">Redeem</button></li>`).join("")}</ul>` : `<div class="empty-chart">No rewards waiting right now</div>`}</section>
      <section class="card span-2"><div class="card-h"><h2 class="h6">Recent stamp activity</h2></div>
        ${(tx.data || []).length ? `<ul class="ledger">${tx.data.map((t) => `<li><span class="lg-n ${t.stamps < 0 ? "neg" : ""}">${t.stamps > 0 ? "+" : ""}${t.stamps}</span><span><a href="#/customers/${t.customer_id}"><b>${esc(t.customers?.name || "")}</b></a><span class="muted sm"> · ${esc(t.type.replace("_", " ").toLowerCase())}${t.orders?.order_number ? " · " + esc(t.orders.order_number) : ""}</span></span><span class="muted sm">${dt(t.created_at)}</span></li>`).join("")}</ul>` : `<div class="empty-chart">Stamps appear as orders are delivered</div>`}</section>
    </div>`;
  bindTips(el);
  el.onclick = async (e) => {
    const t = e.target.closest("[data-redeem]"); if (!t) return;
    if (!(await dialog({ title: "Redeem free beverage?", body: "<p>Marks the reward as used for a walk in drink. To discount an open order, apply it from the order screen.</p>", confirm: "Redeem" }))) return;
    busy(t, async () => { const { error } = await sb.rpc("redeem_reward", { p_reward: t.dataset.redeem, p_order: null }); if (error) return toast(friendlyError(error), "err"); toast("Reward redeemed"); mount(el); });
  };
}
