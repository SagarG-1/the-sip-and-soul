// Settings: business details, ordering and delivery, payments (UPI QR), tax and invoices, loyalty rules, messaging, account.
import { sb, state, loadSettings, callFn } from "./app.js";
import { $, $$, esc, toast, busy, dt } from "./ui.js";
const F = (n, l, v, t = "text", x = "") => `<label class="field"><span>${l}</span><input name="${n}" type="${t}" value="${esc(v ?? "")}" ${x}></label>`;
const C = (n, l, v) => `<label class="check"><input type="checkbox" name="${n}" ${v ? "checked" : ""}><span>${l}</span></label>`;
export async function mount(el) {
  const s = await loadSettings(true);
  const [{ data: q }, { data: staff }] = await Promise.all([sb.from("notification_queue").select("status"), sb.from("staff_profiles").select("*")]);
  const qs = (q || []).reduce((m, r) => ((m[r.status] = (m[r.status] || 0) + 1), m), {});
  el.innerHTML = `<div class="page-head"><div><h1 class="h3">Settings</h1><p class="muted">Saved settings apply to the website, checkout and invoices straight away.</p></div></div>
  <nav class="tabs-s" aria-label="Settings sections">${[["biz", "Business"], ["order", "Ordering"], ["pay", "Payments"], ["tax", "Tax & invoices"], ["loy", "Loyalty"], ["msg", "Messages"], ["acct", "Account"]].map(([k, l], i) => `<a href="#s-${k}" class="${i ? "" : "on"}">${l}</a>`).join("")}</nav>
  <form class="settings" novalidate>
    <section class="card" id="s-biz"><h2 class="h6">Business</h2><div class="grid-f">
      ${F("business_name", "Business name", s.business_name)}${F("tagline", "Tagline", s.tagline)}
      ${F("phone", "Phone", s.phone, "tel")}${F("whatsapp", "WhatsApp number (91 + 10 digits)", s.whatsapp, "tel", 'pattern="91[6-9][0-9]{9}"')}
      ${F("email", "Email", s.email, "email")}${F("website_url", "Website address", s.website_url, "url")}
      ${F("address_line", "Kitchen address", s.address_line)}${F("city", "City", s.city)}${F("state", "State", s.state)}${F("pincode", "Pincode", s.pincode, "text", 'inputmode="numeric" maxlength="6"')}
      ${F("open_time", "Opens at", (s.open_time || "").slice(0, 5), "time")}${F("close_time", "Closes at", (s.close_time || "").slice(0, 5), "time")}</div></section>
    <section class="card" id="s-order"><h2 class="h6">Ordering and delivery</h2>
      <div class="grid-f">${C("pickup_enabled", "Accept pickup orders", s.pickup_enabled)}${C("delivery_enabled", "Accept delivery orders", s.delivery_enabled)}
      ${F("delivery_fee", "Delivery charge (₹)", s.delivery_fee, "number", 'min="0" step="1"')}${F("free_delivery_above", "Free delivery above (₹, blank for never)", s.free_delivery_above, "number", 'min="0" step="1"')}
      ${F("min_order_amount", "Minimum order (₹)", s.min_order_amount, "number", 'min="0" step="1"')}${F("delivery_pincodes", "Delivery pincodes (comma separated, blank for any)", (s.delivery_pincodes || []).join(", "))}</div>
      ${F("delivery_note", "Delivery note shown to customers", s.delivery_note)}
      ${C("show_unavailable_products", "Show out of stock products on the website (with a label)", s.show_unavailable_products)}</section>
    <section class="card" id="s-pay"><h2 class="h6">Payments</h2><div class="grid-f">
      ${C("upi_enabled", "Accept UPI", s.upi_enabled)}${C("cod_enabled", "Accept cash at pickup or on delivery", s.cod_enabled)}
      ${F("upi_id", "UPI ID", s.upi_id, "text", 'placeholder="yourname@okbank"')}${F("upi_payee_name", "UPI payee name", s.upi_payee_name)}</div>
      <div class="img-up"><div class="p-img lg" data-qr>${s.upi_qr_url ? `<img src="${esc(s.upi_qr_url)}" alt="UPI QR">` : `<i class="ph ph-qr-code"></i>`}</div><div><label class="btn ghost sm"><i class="ph ph-upload-simple"></i>Upload UPI QR<input type="file" accept="image/*" data-qrfile hidden></label><p class="muted sm">Shown at checkout. Customers can also tap to open their UPI app.</p><input type="hidden" name="upi_qr_url" value="${esc(s.upi_qr_url || "")}"></div></div>
      ${F("payment_instructions", "Payment instructions", s.payment_instructions)}</section>
    <section class="card" id="s-tax"><h2 class="h6">Tax and invoices</h2><p class="muted sm">Turn on tax only if you are registered. GST numbers are never filled in automatically.</p><div class="grid-f">
      ${C("tax_enabled", "Charge or show tax on invoices", s.tax_enabled)}${C("prices_include_tax", "Menu prices already include tax", s.prices_include_tax)}
      ${F("tax_label", "Tax label", s.tax_label)}${F("tax_rate", "Tax rate (%)", s.tax_rate, "number", 'min="0" max="40" step="0.01"')}
      ${F("gstin", "GSTIN (optional)", s.gstin)}${F("fssai_number", "FSSAI licence number (optional)", s.fssai_number)}
      ${F("order_prefix", "Order number prefix", s.order_prefix)}${F("invoice_prefix", "Invoice number prefix", s.invoice_prefix)}
      ${F("invoice_next", "Next invoice number", s.invoice_next, "number", 'min="1"')}</div>
      <label class="field"><span>Invoice terms and conditions</span><textarea name="invoice_terms" rows="3">${esc(s.invoice_terms || "")}</textarea></label></section>
    <section class="card" id="s-loy"><h2 class="h6">Loyalty rules</h2><div class="grid-f">
      ${F("welcome_stamps", "Welcome stamps for new customers", s.welcome_stamps, "number", 'min="0" max="10"')}${F("stamps_per_order", "Stamps per delivered order", s.stamps_per_order, "number", 'min="0" max="5"')}
      ${F("reward_threshold", "Stamps needed for a reward", s.reward_threshold, "number", 'min="1" max="20"')}${F("reward_description", "Reward", s.reward_description)}</div></section>
    <div class="save-bar"><span class="muted sm" data-dirty>All changes saved</span><button class="btn primary" type="submit"><i class="ph ph-floppy-disk"></i>Save settings</button></div>
  </form>
  <section class="card" id="s-msg"><h2 class="h6">Customer messages</h2>
    <p class="muted">Order updates are queued for every step. With WhatsApp Business Cloud API secrets set on Supabase they send automatically; otherwise use the Send button on each order.</p>
    <div class="health">${["PENDING", "SENT", "SKIPPED", "FAILED"].map((k) => `<div class="mini"><span class="muted sm">${{ PENDING: "Waiting", SENT: "Sent", SKIPPED: "Not sent (no provider)", FAILED: "Failed" }[k]}</span><b>${qs[k] || 0}</b></div>`).join("")}</div>
    <button class="btn ghost" data-process><i class="ph ph-paper-plane-tilt"></i>Send waiting messages now</button></section>
  <section class="card" id="s-acct"><h2 class="h6">Account and team</h2><p>Signed in as <b>${esc(state.user.email)}</b></p>
    <ul class="plain-list">${(staff || []).map((m) => `<li><i class="ph ph-user-circle"></i><span>${esc(m.email)} ${m.is_active ? "" : "(inactive)"}</span></li>`).join("")}</ul>
    <p class="muted sm">To add a team member: create their login in Supabase Authentication, then add them to staff_profiles (see the setup guide).</p>
    <form class="pw grid-f" novalidate><label class="field"><span>New password</span><input type="password" name="pw" minlength="8" autocomplete="new-password"></label><label class="field"><span>Repeat password</span><input type="password" name="pw2" autocomplete="new-password"></label><button class="btn ghost" type="submit">Change password</button></form></section>`;
  const fm = $("form.settings", el);
  fm.addEventListener("input", () => ($("[data-dirty]", el).textContent = "Unsaved changes"));
  $$(".tabs-s a", el).forEach((a) => a.addEventListener("click", () => { $$(".tabs-s a", el).forEach((x) => x.classList.toggle("on", x === a)); }));
  $("[data-qrfile]", el).addEventListener("change", async (e) => {
    const file = e.target.files[0]; if (!file) return; if (file.size > 2 * 1024 * 1024) return toast("QR image is over 2 MB", "err");
    const path = `upi-qr-${Date.now()}.${file.name.split(".").pop().toLowerCase()}`;
    const { error } = await sb.storage.from("brand").upload(path, file, { contentType: file.type }); if (error) return toast(error.message, "err");
    const url = sb.storage.from("brand").getPublicUrl(path).data.publicUrl; fm.upi_qr_url.value = url; $("[data-qr]", el).innerHTML = `<img src="${esc(url)}" alt="UPI QR">`; $("[data-dirty]", el).textContent = "Unsaved changes"; toast("QR uploaded. Save to apply.");
  });
  fm.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = (n) => fm[n].value.trim(), num = (n) => (fm[n].value === "" ? null : Number(fm[n].value)), chk = (n) => fm[n].checked;
    if (v("whatsapp") && !/^91[6-9]\d{9}$/.test(v("whatsapp"))) return toast("WhatsApp number must be 91 followed by a 10 digit mobile number", "err");
    const pins = v("delivery_pincodes").split(/[\s,]+/).filter(Boolean);
    if (pins.some((p) => !/^[1-9]\d{5}$/.test(p))) return toast("Delivery pincodes must be 6 digits each", "err");
    const row = { business_name: v("business_name"), tagline: v("tagline") || null, phone: v("phone") || null, whatsapp: v("whatsapp") || null, email: v("email") || null, website_url: v("website_url") || null,
      address_line: v("address_line") || null, city: v("city") || null, state: v("state") || null, pincode: v("pincode") || null, open_time: v("open_time") || "10:00", close_time: v("close_time") || "21:00",
      pickup_enabled: chk("pickup_enabled"), delivery_enabled: chk("delivery_enabled"), delivery_fee: num("delivery_fee") ?? 0, free_delivery_above: num("free_delivery_above"), min_order_amount: num("min_order_amount") ?? 0,
      delivery_pincodes: pins, delivery_note: v("delivery_note") || null, show_unavailable_products: chk("show_unavailable_products"),
      upi_enabled: chk("upi_enabled"), cod_enabled: chk("cod_enabled"), upi_id: v("upi_id") || null, upi_payee_name: v("upi_payee_name") || null, upi_qr_url: v("upi_qr_url") || null, payment_instructions: v("payment_instructions") || null,
      tax_enabled: chk("tax_enabled"), prices_include_tax: chk("prices_include_tax"), tax_label: v("tax_label") || "GST", tax_rate: num("tax_rate") ?? 0, gstin: v("gstin") || null, fssai_number: v("fssai_number") || null,
      order_prefix: v("order_prefix") || "SS", invoice_prefix: v("invoice_prefix") || "INV", invoice_next: num("invoice_next") || 1, invoice_terms: v("invoice_terms") || null,
      welcome_stamps: num("welcome_stamps") ?? 2, stamps_per_order: num("stamps_per_order") ?? 1, reward_threshold: num("reward_threshold") || 7, reward_description: v("reward_description") || "One free beverage of your choice" };
    if (!row.business_name) return toast("Business name is required", "err");
    if (!row.pickup_enabled && !row.delivery_enabled) return toast("Turn on pickup or delivery so customers can order", "err");
    if (!row.upi_enabled && !row.cod_enabled) return toast("Turn on at least one payment method", "err");
    if (row.upi_enabled && !row.upi_id) return toast("Add your UPI ID or turn off UPI", "err");
    busy($("[type=submit]", fm), async () => { const { error } = await sb.from("settings").update(row).eq("id", 1); if (error) return toast(error.message, "err"); await loadSettings(true); $("[data-dirty]", el).textContent = "All changes saved"; toast("Settings saved"); });
  });
  $("[data-process]", el).addEventListener("click", (e) => busy(e.currentTarget, async () => { try { const r = await callFn("notify", {}); toast(`${r.processed} message${r.processed === 1 ? "" : "s"} processed`); } catch (err) { toast(err.message, "err"); } }));
  $("form.pw", el).addEventListener("submit", async (e) => {
    e.preventDefault(); const a = e.target.pw.value, b = e.target.pw2.value;
    if (a.length < 8) return toast("Use at least 8 characters", "err"); if (a !== b) return toast("Passwords do not match", "err");
    const { error } = await sb.auth.updateUser({ password: a }); if (error) return toast(error.message, "err"); e.target.reset(); toast("Password changed");
  });
}
