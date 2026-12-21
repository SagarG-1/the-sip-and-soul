// Invoices: searchable list, open PDF (signed link), reissue.
import { sb, callFn } from "./app.js";
import { $, esc, money, dt, toast, dialog, busy, skeleton } from "./ui.js";
let all = [];
export async function mount(el) {
  el.innerHTML = `<div class="page-head"><div><h1 class="h3">Invoices</h1><p class="muted">Created automatically for every order. Earlier versions are kept when you reissue.</p></div></div>
    <div class="filters"><label class="search-in"><i class="ph ph-magnifying-glass"></i><input data-q placeholder="Invoice or order number, customer" aria-label="Search invoices"></label>
      <label class="check pill"><input type="checkbox" data-all><span>Show earlier versions</span></label></div><div data-list>${skeleton(6, 56)}</div>`;
  const { data, error } = await sb.from("invoices").select("*, orders(order_number,customer_name,fulfilment,payment_status)").order("issued_at", { ascending: false }).limit(500);
  if (error) { $("[data-list]", el).innerHTML = `<p>${esc(error.message)}</p>`; return; }
  all = data; const render = () => {
    const q = $("[data-q]", el).value.toLowerCase(), showAll = $("[data-all]", el).checked;
    const rows = all.filter((i) => (showAll || i.is_current) && (!q || (i.invoice_number + i.orders?.order_number + i.orders?.customer_name).toLowerCase().includes(q)));
    $("[data-list]", el).innerHTML = rows.length ? `<div class="table-cards"><div class="tc-head"><span>Invoice</span><span>Order</span><span>Customer</span><span>Total</span><span></span></div>
      ${rows.map((i) => `<div class="tc-row${i.is_current ? "" : " off"}"><span><b>${esc(i.invoice_number)}</b><span class="muted sm">${dt(i.issued_at)}${i.version > 1 ? " · v" + i.version : ""}${i.is_current ? "" : " · superseded"}</span></span>
        <span data-l="Order"><a href="#/orders/${i.order_id}">${esc(i.orders?.order_number || "")}</a></span><span data-l="Customer">${esc(i.orders?.customer_name || "")}</span><span data-l="Total">${money(i.total)}</span>
        <span class="btn-row"><button class="btn ghost xs" data-open="${esc(i.storage_path || "")}" ${i.storage_path ? "" : "disabled"}><i class="ph ph-file-pdf"></i>Open</button>${i.is_current ? `<button class="btn ghost xs" data-re="${i.order_id}"><i class="ph ph-arrows-clockwise"></i>Reissue</button>` : ""}</span></div>`).join("")}</div>`
      : `<div class="empty-state"><i class="ph ph-file-text"></i><h2 class="h6">No invoices yet</h2><p class="muted">They are created automatically when customers order.</p></div>`;
  };
  el.addEventListener("input", render); el.addEventListener("change", render); render();
  el.onclick = async (e) => {
    const o = e.target.closest("[data-open]"); if (o && o.dataset.open) { const w = window.open("about:blank"); const { data, error } = await sb.storage.from("invoices").createSignedUrl(o.dataset.open, 300); if (error) { w.close(); return toast(error.message, "err"); } w.location = data.signedUrl; }
    const r = e.target.closest("[data-re]"); if (r) {
      const reason = await dialog({ title: "Reissue invoice", input: { label: "Reason", placeholder: "For example: address corrected" }, confirm: "Reissue" }); if (reason === null) return;
      busy(r, async () => { try { await callFn("order-invoice", { order_id: r.dataset.re, reissue: true, reason }); toast("Invoice reissued"); mount(el); } catch (err) { toast(err.message, "err"); } });
    }
  };
}
