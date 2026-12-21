// Menu management: categories, products, quick availability, inventory, add ons, images.
import { sb, assetUrl } from "./app.js";
import { $, $$, esc, money, AVAIL, availChip, toast, dialog, panel, busy, skeleton, friendlyError } from "./ui.js";

let root, cats = [], prods = [], inv = {}, addons = [], f = { q: "", cat: "", av: "", show: "active" };
export async function mount(el, { params }) {
  root = el; if (params.av) f.av = params.av;
  el.innerHTML = `<div class="page-head"><div><h1 class="h3">Menu</h1><p class="muted">Changes go live on the website within a minute.</p></div>
    <div class="btn-row"><button class="btn ghost" data-new-cat><i class="ph ph-folder-plus"></i>Category</button><button class="btn primary" data-new-prod><i class="ph ph-plus"></i>Add product</button></div></div>
    <section class="kpis" data-stats></section>
    <div class="menu-layout">
      <aside class="cat-panel card" aria-label="Categories"><div class="card-h"><h2 class="h6">Categories</h2></div><ul data-cats></ul></aside>
      <section>
        <div class="filters"><label class="search-in"><i class="ph ph-magnifying-glass"></i><input data-f="q" placeholder="Search products" aria-label="Search products"></label>
          <select data-f="av" aria-label="Availability"><option value="">Any availability</option>${Object.keys(AVAIL).map((k) => `<option value="${k}">${AVAIL[k].label}</option>`).join("")}</select>
          <select data-f="show" aria-label="Active"><option value="active">Active products</option><option value="all">Include deactivated</option></select></div>
        <div data-prods>${skeleton(6, 72)}</div>
        <section class="card" style="margin-top:16px"><div class="card-h"><h2 class="h6">Add ons for drinks</h2><button class="btn ghost sm" data-new-addon><i class="ph ph-plus"></i>Add on</button></div><div data-addons></div></section>
      </section>
    </div>`;
  $("[data-f=av]", el).value = f.av;
  el.addEventListener("input", (e) => { const k = e.target.dataset.f; if (k) { f[k] = e.target.value; renderProds(); } });
  el.addEventListener("change", onChange); el.addEventListener("click", onClick);
  await load();
}
async function load() {
  const [c, p, i, a] = await Promise.all([
    sb.from("product_categories").select("*").order("sort_order"),
    sb.from("products").select("*").order("sort_order"),
    sb.from("product_inventory").select("*"),
    sb.from("addons").select("*").order("sort_order"),
  ]);
  if (c.error || p.error) { toast((c.error || p.error).message, "err"); return; }
  cats = c.data; prods = p.data; inv = Object.fromEntries((i.data || []).map((x) => [x.product_id, x])); addons = a.data || [];
  render();
}
function render() { renderStats(); renderCats(); renderProds(); renderAddons(); }
function renderStats() {
  const act = prods.filter((p) => p.is_active), n = (s) => act.filter((p) => p.availability === s).length;
  const low = act.filter((p) => p.track_inventory && inv[p.id] && inv[p.id].quantity <= inv[p.id].low_stock_threshold).length;
  $("[data-stats]", root).innerHTML = [["Products", act.length, "ph-coffee", ""], ["Available", n("AVAILABLE"), "ph-check-circle", "AVAILABLE"], ["Out of stock", n("OUT_OF_STOCK"), "ph-prohibit", "OUT_OF_STOCK"], ["Paused", n("TEMP_UNAVAILABLE"), "ph-pause-circle", "TEMP_UNAVAILABLE"], ["Low stock", low, "ph-warning", ""], ["Categories", cats.filter((c) => c.is_active).length, "ph-folders", ""]]
    .map(([l, v, i, k]) => `<button class="kpi${f.av === k && k ? " on" : ""}" data-av="${k}" ${k ? `style="--c:${AVAIL[k].c}"` : ""}><span class="kpi-i"><i class="ph ${i}"></i></span><span class="muted sm">${l}</span><b class="kpi-v">${v}</b></button>`).join("");
}
function renderCats() {
  $("[data-cats]", root).innerHTML = `<li><button class="cat-btn${!f.cat ? " on" : ""}" data-cat=""><span>All products</span><b>${prods.filter((p) => p.is_active).length}</b></button></li>` +
    cats.map((c, i) => `<li class="${c.is_active ? "" : "off"}"><button class="cat-btn${f.cat === c.id ? " on" : ""}" data-cat="${c.id}"><span>${esc(c.name)}${c.is_drink ? ' <i class="ph ph-drop muted" title="Drinks: add ons and rewards apply"></i>' : ""}</span><b>${prods.filter((p) => p.category_id === c.id && p.is_active).length}</b></button>
      <span class="cat-tools"><button class="icon-btn xs" data-up="${i}" aria-label="Move up" ${i === 0 ? "disabled" : ""}><i class="ph ph-caret-up"></i></button><button class="icon-btn xs" data-down="${i}" aria-label="Move down" ${i === cats.length - 1 ? "disabled" : ""}><i class="ph ph-caret-down"></i></button><button class="icon-btn xs" data-edit-cat="${c.id}" aria-label="Edit ${esc(c.name)}"><i class="ph ph-pencil-simple"></i></button></span></li>`).join("");
}
function renderProds() {
  const q = f.q.toLowerCase();
  const rows = prods.filter((p) => (f.show === "all" || p.is_active) && (!f.cat || p.category_id === f.cat) && (!f.av || p.availability === f.av) && (!q || (p.name + " " + (p.description || "")).toLowerCase().includes(q)));
  const box = $("[data-prods]", root);
  if (!rows.length) { box.innerHTML = `<div class="empty-state"><i class="ph ph-coffee"></i><h2 class="h6">No products match</h2><p class="muted">Clear the filters or add a new product.</p><button class="btn primary" data-new-prod><i class="ph ph-plus"></i>Add product</button></div>`; return; }
  box.innerHTML = `<div class="prod-list">${rows.map((p) => {
    const c = cats.find((x) => x.id === p.category_id), st = inv[p.id];
    return `<article class="prod${p.is_active ? "" : " off"}" style="--c:${AVAIL[p.availability].c}">
      <div class="p-img">${p.image_url ? `<img src="${esc(assetUrl(p.image_url))}" alt="" loading="lazy">` : `<i class="ph ph-image"></i>`}</div>
      <div class="p-main"><b>${esc(p.name)}</b>${p.is_featured ? ' <i class="ph-fill ph-star" style="color:var(--tangerine)" title="Featured"></i>' : ""}
        <p class="muted sm">${esc(c?.name || "")}${p.size_label ? " · " + esc(p.size_label) : ""}${p.track_inventory && st ? ` · <span class="${st.quantity <= st.low_stock_threshold ? "warn-t" : ""}">${st.quantity} in stock</span>` : ""}${p.is_active ? "" : " · Deactivated"}</p></div>
      <label class="price-in" title="Price"><span>₹</span><input type="number" min="0" step="1" value="${Number(p.price)}" data-price="${p.id}" aria-label="Price of ${esc(p.name)}"></label>
      <div class="av-toggle" role="radiogroup" aria-label="Availability of ${esc(p.name)}">${["AVAILABLE", "OUT_OF_STOCK", "TEMP_UNAVAILABLE"].map((k) => `<button role="radio" aria-checked="${p.availability === k}" data-av-set="${k}" data-pid="${p.id}" style="--c:${AVAIL[k].c};--bg:${AVAIL[k].bg}" title="${AVAIL[k].label}">${AVAIL[k].label}</button>`).join("")}</div>
      <button class="icon-btn" data-edit="${p.id}" aria-label="Edit ${esc(p.name)}"><i class="ph ph-pencil-simple"></i></button></article>`;
  }).join("")}</div>`;
}
function renderAddons() {
  $("[data-addons]", root).innerHTML = addons.length ? `<ul class="addon-list">${addons.map((a) => `<li class="${a.is_active ? "" : "off"}"><span>${esc(a.name)}</span><b>+${money(a.price)}</b><label class="switch sm"><input type="checkbox" data-addon-active="${a.id}" ${a.is_active ? "checked" : ""}><span></span></label><button class="icon-btn xs" data-edit-addon="${a.id}" aria-label="Edit ${esc(a.name)}"><i class="ph ph-pencil-simple"></i></button></li>`).join("")}</ul>` : `<p class="muted">No add ons yet.</p>`;
}

async function onChange(e) {
  const pid = e.target.dataset.price;
  if (pid) {
    const v = Number(e.target.value); const p = prods.find((x) => x.id === pid);
    if (!(v >= 0) || v > 100000) { toast("Enter a valid price", "err"); e.target.value = p.price; return; }
    const { error } = await sb.from("products").update({ price: v }).eq("id", pid);
    if (error) return toast(error.message, "err"); p.price = v; toast(`${p.name} now ${money(v)}`);
  }
  const ad = e.target.dataset.addonActive;
  if (ad) { const { error } = await sb.from("addons").update({ is_active: e.target.checked }).eq("id", ad); if (error) return toast(error.message, "err"); addons.find((a) => a.id === ad).is_active = e.target.checked; renderAddons(); }
}
async function onClick(e) {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.avSet) {
    const p = prods.find((x) => x.id === t.dataset.pid), to = t.dataset.avSet; if (p.availability === to) return;
    return busy(t, async () => { const { error } = await sb.from("products").update({ availability: to }).eq("id", p.id); if (error) return toast(error.message, "err"); p.availability = to; renderStats(); renderProds(); toast(`${p.name}: ${AVAIL[to].label}`); });
  }
  if (t.dataset.av !== undefined && t.classList.contains("kpi")) { f.av = f.av === t.dataset.av ? "" : t.dataset.av; $("[data-f=av]", root).value = f.av; renderStats(); renderProds(); return; }
  if (t.dataset.cat !== undefined) { f.cat = t.dataset.cat; renderCats(); renderProds(); return; }
  if (t.dataset.up || t.dataset.down) { const i = +(t.dataset.up ?? t.dataset.down), j = t.dataset.up ? i - 1 : i + 1; return swap(cats[i], cats[j]); }
  if (t.dataset.editCat || t.matches("[data-new-cat]")) return catEditor(cats.find((c) => c.id === t.dataset.editCat));
  if (t.dataset.edit || t.matches("[data-new-prod]")) return prodEditor(prods.find((p) => p.id === t.dataset.edit));
  if (t.dataset.editAddon || t.matches("[data-new-addon]")) return addonEditor(addons.find((a) => a.id === t.dataset.editAddon));
}
async function swap(a, b) {
  const sa = a.sort_order, sb2 = b.sort_order === sa ? sa + 1 : b.sort_order;
  const r1 = await sb.from("product_categories").update({ sort_order: sb2 }).eq("id", a.id), r2 = await sb.from("product_categories").update({ sort_order: sa }).eq("id", b.id);
  if (r1.error || r2.error) return toast((r1.error || r2.error).message, "err"); await load();
}
const slugify = (s) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function catEditor(c) {
  const isNew = !c; c = c || { name: "", description: "", is_drink: true, is_active: true, image_url: "" };
  panel(isNew ? "New category" : "Edit category", `<form class="form" novalidate>
    <label class="field"><span>Name</span><input name="name" value="${esc(c.name)}" required maxlength="60"></label>
    <label class="field"><span>Short description</span><textarea name="description" rows="2" maxlength="200">${esc(c.description || "")}</textarea></label>
    <label class="field"><span>Image URL (optional)</span><input name="image_url" value="${esc(c.image_url || "")}" placeholder="assets/matcha-whisk.jpg or https://"></label>
    <label class="check"><input type="checkbox" name="is_drink" ${c.is_drink ? "checked" : ""}><span>Drinks category (add ons and free beverage rewards apply)</span></label>
    <label class="check"><input type="checkbox" name="is_active" ${c.is_active ? "checked" : ""}><span>Show on the website</span></label>
    <p class="form-msg" role="alert"></p><div class="btn-row"><button class="btn primary" type="submit">Save category</button></div></form>`, {
    width: 460, onMount: (p, close) => $("form", p).addEventListener("submit", async (e) => {
      e.preventDefault(); const fm = e.target, msg = $(".form-msg", p);
      const row = { name: fm.name.value.trim(), description: fm.description.value.trim() || null, image_url: fm.image_url.value.trim() || null, is_drink: fm.is_drink.checked, is_active: fm.is_active.checked };
      if (row.name.length < 2) { msg.textContent = "Enter a category name."; return; }
      await busy($("[type=submit]", fm), async () => {
        const res = isNew ? await sb.from("product_categories").insert({ ...row, slug: slugify(row.name) + "-" + Math.random().toString(36).slice(2, 5), sort_order: (Math.max(0, ...cats.map((x) => x.sort_order)) + 10) }) : await sb.from("product_categories").update(row).eq("id", c.id);
        if (res.error) { msg.textContent = res.error.message; return; } toast("Category saved"); close(); load();
      });
    }),
  });
}

function prodEditor(p) {
  const isNew = !p; p = p || { name: "", description: "", price: "", original_price: "", category_id: f.cat || cats[0]?.id, size_label: "", diet: "VEG", ingredients: "", allergens: "", prep_notes: "", sort_order: 100, is_featured: false, is_active: true, availability: "AVAILABLE", schedule: null, track_inventory: false, image_url: "" };
  const st = inv[p.id] || { quantity: 0, low_stock_threshold: 5 }, sch = p.schedule || { days: [1, 2, 3, 4, 5, 6, 7], from: "10:00", to: "21:00" };
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  panel(isNew ? "Add product" : "Edit product", `<form class="form" novalidate>
    <div class="img-up"><div class="p-img lg" data-prev>${p.image_url ? `<img src="${esc(assetUrl(p.image_url))}" alt="">` : `<i class="ph ph-image"></i>`}</div>
      <div><label class="btn ghost sm"><i class="ph ph-upload-simple"></i>Upload image<input type="file" accept="image/png,image/jpeg,image/webp" name="file" hidden></label><p class="muted sm">JPG, PNG or WebP up to 3 MB. Square works best.</p><input type="hidden" name="image_url" value="${esc(p.image_url || "")}"></div></div>
    <label class="field"><span>Product name</span><input name="name" value="${esc(p.name)}" required maxlength="120"></label>
    <label class="field"><span>Description</span><textarea name="description" rows="2" maxlength="300">${esc(p.description || "")}</textarea></label>
    <div class="grid-f"><label class="field"><span>Category</span><select name="category_id">${cats.map((c) => `<option value="${c.id}" ${c.id === p.category_id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
      <label class="field"><span>Dietary</span><select name="diet">${["VEG", "EGG", "VEGAN", "OTHER"].map((d) => `<option ${p.diet === d ? "selected" : ""} value="${d}">${{ VEG: "Vegetarian", EGG: "Contains egg", VEGAN: "Vegan", OTHER: "Other" }[d]}</option>`).join("")}</select></label></div>
    <div class="grid-f3"><label class="field"><span>Selling price (₹)</span><input name="price" type="number" min="0" step="1" value="${esc(p.price)}" required></label>
      <label class="field"><span>Original price (₹, optional)</span><input name="original_price" type="number" min="0" step="1" value="${esc(p.original_price ?? "")}"></label>
      <label class="field"><span>Size or serving</span><input name="size_label" value="${esc(p.size_label || "")}" placeholder="e.g. 450 ml"></label></div>
    <label class="field"><span>Ingredients</span><textarea name="ingredients" rows="2">${esc(p.ingredients || "")}</textarea></label>
    <div class="grid-f"><label class="field"><span>Allergens</span><input name="allergens" value="${esc(p.allergens || "")}" placeholder="Dairy, nuts, gluten"></label>
      <label class="field"><span>Display order</span><input name="sort_order" type="number" value="${esc(p.sort_order)}"></label></div>
    <label class="field"><span>Preparation notes (kitchen only)</span><textarea name="prep_notes" rows="2">${esc(p.prep_notes || "")}</textarea></label>
    <fieldset class="field"><legend>Availability</legend><div class="av-toggle wide">${Object.keys(AVAIL).map((k) => `<label style="--c:${AVAIL[k].c};--bg:${AVAIL[k].bg}"><input type="radio" name="availability" value="${k}" ${p.availability === k ? "checked" : ""}><span>${AVAIL[k].label}</span></label>`).join("")}</div></fieldset>
    <div class="sched" ${p.availability === "SCHEDULED" ? "" : "hidden"}><p class="sm muted">Orderable only on these days and times</p><div class="days">${days.map((d, i) => `<label><input type="checkbox" name="d" value="${i + 1}" ${sch.days?.includes(i + 1) ? "checked" : ""}><span>${d}</span></label>`).join("")}</div>
      <div class="grid-f"><label class="field"><span>From</span><input type="time" name="from" value="${esc(sch.from || "10:00")}"></label><label class="field"><span>To</span><input type="time" name="to" value="${esc(sch.to || "21:00")}"></label></div></div>
    <label class="check"><input type="checkbox" name="track_inventory" ${p.track_inventory ? "checked" : ""}><span>Track stock quantity for this product</span></label>
    <div class="grid-f inv" ${p.track_inventory ? "" : "hidden"}><label class="field"><span>In stock</span><input type="number" min="0" name="quantity" value="${st.quantity}"></label><label class="field"><span>Low stock alert at</span><input type="number" min="0" name="low" value="${st.low_stock_threshold}"></label></div>
    <label class="check"><input type="checkbox" name="is_featured" ${p.is_featured ? "checked" : ""}><span>Featured product</span></label>
    <label class="check"><input type="checkbox" name="is_active" ${p.is_active ? "checked" : ""}><span>Active (shown on the website). Untick to deactivate; past orders keep their details.</span></label>
    <p class="form-msg" role="alert"></p><div class="btn-row"><button class="btn primary" type="submit">${isNew ? "Add product" : "Save changes"}</button></div></form>`, {
    width: 620, onMount: (pn, close) => {
      const fm = $("form", pn);
      fm.addEventListener("change", async (e) => {
        if (e.target.name === "availability") $(".sched", pn).hidden = e.target.value !== "SCHEDULED";
        if (e.target.name === "track_inventory") $(".inv", pn).hidden = !e.target.checked;
        if (e.target.name === "file" && e.target.files[0]) {
          const file = e.target.files[0]; if (file.size > 3 * 1024 * 1024) return toast("Image is over 3 MB. Please use a smaller one.", "err");
          $("[data-prev]", pn).innerHTML = `<div class="skel" style="width:100%;height:100%"></div>`;
          const path = `products/${Date.now()}-${slugify(file.name.replace(/\.\w+$/, ""))}.${file.name.split(".").pop().toLowerCase()}`;
          const { error } = await sb.storage.from("product-images").upload(path, file, { upsert: false, contentType: file.type });
          if (error) { toast("Upload failed: " + error.message, "err"); $("[data-prev]", pn).innerHTML = `<i class="ph ph-image"></i>`; return; }
          const url = sb.storage.from("product-images").getPublicUrl(path).data.publicUrl;
          fm.image_url.value = url; $("[data-prev]", pn).innerHTML = `<img src="${esc(url)}" alt="">`; toast("Image uploaded");
        }
      });
      fm.addEventListener("submit", async (e) => {
        e.preventDefault(); const msg = $(".form-msg", pn);
        const row = { name: fm.name.value.trim(), description: fm.description.value.trim() || null, category_id: fm.category_id.value, diet: fm.diet.value, price: Number(fm.price.value),
          original_price: fm.original_price.value ? Number(fm.original_price.value) : null, size_label: fm.size_label.value.trim() || null, ingredients: fm.ingredients.value.trim() || null,
          allergens: fm.allergens.value.trim() || null, prep_notes: fm.prep_notes.value.trim() || null, sort_order: Number(fm.sort_order.value) || 0, availability: fm.availability.value,
          schedule: fm.availability.value === "SCHEDULED" ? { days: $$("[name=d]:checked", fm).map((x) => +x.value), from: fm.from.value, to: fm.to.value } : null,
          track_inventory: fm.track_inventory.checked, is_featured: fm.is_featured.checked, is_active: fm.is_active.checked, image_url: fm.image_url.value || null };
        if (row.name.length < 2) return (msg.textContent = "Enter a product name.");
        if (!(row.price >= 0) || fm.price.value === "") return (msg.textContent = "Enter a selling price.");
        if (!row.category_id) return (msg.textContent = "Create a category first.");
        await busy($("[type=submit]", fm), async () => {
          let id = p.id, res;
          if (isNew) { res = await sb.from("products").insert({ ...row, slug: slugify(row.name) + "-" + Math.random().toString(36).slice(2, 6) }).select("id").single(); id = res.data?.id; }
          else res = await sb.from("products").update(row).eq("id", p.id);
          if (res.error) { msg.textContent = res.error.message; return; }
          if (row.track_inventory) { const r2 = await sb.from("product_inventory").upsert({ product_id: id, quantity: Math.max(0, +fm.quantity.value || 0), low_stock_threshold: Math.max(0, +fm.low.value || 0), updated_at: new Date().toISOString() }); if (r2.error) { msg.textContent = r2.error.message; return; } }
          toast(isNew ? "Product added" : "Product saved"); close(); load();
        });
      });
    },
  });
}
function addonEditor(a) {
  const isNew = !a; a = a || { name: "", price: "", sort_order: 100, is_active: true };
  panel(isNew ? "New add on" : "Edit add on", `<form class="form" novalidate><label class="field"><span>Name</span><input name="name" value="${esc(a.name)}" maxlength="60"></label>
    <div class="grid-f"><label class="field"><span>Price (₹)</span><input name="price" type="number" min="0" value="${esc(a.price)}"></label><label class="field"><span>Display order</span><input name="sort_order" type="number" value="${esc(a.sort_order)}"></label></div>
    <p class="form-msg"></p><div class="btn-row"><button class="btn primary" type="submit">Save add on</button></div></form>`, {
    width: 420, onMount: (pn, close) => $("form", pn).addEventListener("submit", async (e) => {
      e.preventDefault(); const fm = e.target, row = { name: fm.name.value.trim(), price: Number(fm.price.value), sort_order: Number(fm.sort_order.value) || 0 };
      if (row.name.length < 2 || !(row.price >= 0) || fm.price.value === "") { $(".form-msg", pn).textContent = "Enter a name and price."; return; }
      const res = isNew ? await sb.from("addons").insert(row) : await sb.from("addons").update(row).eq("id", a.id);
      if (res.error) { $(".form-msg", pn).textContent = res.error.message; return; } toast("Add on saved"); close(); load();
    }),
  });
}
