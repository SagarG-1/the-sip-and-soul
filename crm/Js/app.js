// thé Sip & Soul CRM: auth, layout, router, realtime alerts
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { $, $$, esc, toast, chime, dialog } from "./ui.js";

const CFG = window.CRM_CONFIG || {};
export const sb = CFG.supabaseUrl ? createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
export const state = { user: null, settings: null, newOrders: 0 };

const NAV = [
  ["dashboard", "Dashboard", "ph-squares-four"], ["orders", "Orders", "ph-receipt"], ["menu", "Menu", "ph-coffee"],
  ["customers", "Customers", "ph-users-three"], ["loyalty", "Loyalty & rewards", "ph-seal-check"], ["invoices", "Invoices", "ph-file-text"],
  ["reports", "Reports", "ph-chart-line-up"], ["settings", "Settings", "ph-gear-six"],
];
const loaders = {
  dashboard: () => import("./dashboard.js"), orders: () => import("./orders.js"), menu: () => import("./menu.js"),
  customers: () => import("./customers.js"), loyalty: () => import("./loyalty.js"), invoices: () => import("./invoices.js"),
  reports: () => import("./reports.js"), settings: () => import("./settings.js"),
};

/* ---------- auth screens ---------- */
function authScreen(mode = "login", msg = "") {
  document.body.className = "auth";
  $("#root").innerHTML = `<main class="auth-wrap"><form class="auth-card" novalidate>
    <img src="assets/logo-emerald.png" alt="thé Sip &amp; Soul" class="auth-logo">
    <h1 class="h4">${mode === "reset" ? "Set a new password" : mode === "forgot" ? "Reset your password" : "Sign in to the CRM"}</h1>
    <p class="muted">${mode === "reset" ? "Choose a strong password you have not used before." : mode === "forgot" ? "We will email you a link to reset your password." : "Orders, menu, customers and loyalty in one place."}</p>
    ${mode !== "reset" ? `<label class="field"><span>Email</span><input name="email" type="email" autocomplete="username" required></label>` : ""}
    ${mode !== "forgot" ? `<label class="field"><span>${mode === "reset" ? "New password" : "Password"}</span><input name="password" type="password" autocomplete="${mode === "reset" ? "new-password" : "current-password"}" minlength="8" required></label>` : ""}
    <p class="form-msg" role="alert">${esc(msg)}</p>
    <button class="btn primary lg" type="submit">${mode === "reset" ? "Save password" : mode === "forgot" ? "Send reset link" : "Sign in"}</button>
    ${mode === "login" ? `<button class="link" type="button" data-mode="forgot">Forgot password?</button>` : mode === "forgot" ? `<button class="link" type="button" data-mode="login">Back to sign in</button>` : ""}
  </form></main>`;
  const f = $("form");
  f.addEventListener("click", (e) => { const m = e.target.closest("[data-mode]"); if (m) authScreen(m.dataset.mode); });
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("button[type=submit]", f), out = $(".form-msg", f), email = f.email?.value.trim(), pw = f.password?.value;
    out.textContent = ""; out.className = "form-msg";
    if (mode !== "reset" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || "")) { out.textContent = "Enter a valid email address."; return; }
    if (mode !== "forgot" && (!pw || pw.length < (mode === "reset" ? 8 : 1))) { out.textContent = mode === "reset" ? "Use at least 8 characters." : "Enter your password."; return; }
    btn.disabled = true; btn.classList.add("loading");
    try {
      if (mode === "login") {
        const { error } = await sb.auth.signInWithPassword({ email, password: pw });
        if (error) throw new Error(error.message.includes("Invalid") ? "Email or password is incorrect." : error.message);
      } else if (mode === "forgot") {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
        if (error) throw error;
        out.className = "form-msg ok"; out.textContent = "Reset link sent to " + email + ". Check your inbox.";
      } else {
        const { error } = await sb.auth.updateUser({ password: pw });
        if (error) throw error;
        toast("Password updated"); history.replaceState(null, "", location.pathname); boot();
      }
    } catch (err) { out.textContent = err.message || "Sign in failed. Try again."; }
    finally { btn.disabled = false; btn.classList.remove("loading"); }
  });
}

/* ---------- layout ---------- */
function shell() {
  document.body.className = "app";
  $("#root").innerHTML = `
  <a class="skip" href="#view">Skip to content</a>
  <aside class="sidebar" aria-label="Main navigation">
    <div class="brand"><img src="assets/logo-white.png" alt=""><div><b>thé Sip &amp; Soul</b><span>Order CRM</span></div></div>
    <nav>${NAV.map(([k, l, i]) => `<a href="#/${k}" data-nav="${k}"><i class="ph ${i}"></i><span>${l}</span>${k === "orders" ? '<b class="nav-badge" data-new hidden>0</b>' : ""}</a>`).join("")}</nav>
    <div class="side-foot"><span class="live" title="Live updates"><i></i>Live</span><button class="link light" data-logout><i class="ph ph-sign-out"></i>Sign out</button></div>
  </aside>
  <div class="main">
    <header class="topbar">
      <button class="icon-btn only-m" data-more aria-label="Open navigation"><i class="ph ph-list"></i></button>
      <form class="gsearch" role="search"><i class="ph ph-magnifying-glass"></i><input name="q" placeholder="Search order number, name or phone" aria-label="Search orders"></form>
      <div class="top-actions">
        <a class="btn ghost sm hide-s" href="${esc(CFG.websiteUrl || "#")}" target="_blank" rel="noopener"><i class="ph ph-globe"></i>Website</a>
        <span class="me" title="${esc(state.user.email)}">${esc(state.user.email[0].toUpperCase())}</span>
      </div>
    </header>
    <main id="view" tabindex="-1"></main>
  </div>
  <nav class="tabbar" aria-label="Quick navigation">${NAV.slice(0, 4).map(([k, l, i]) => `<a href="#/${k}" data-nav="${k}"><i class="ph ${i}"></i><span>${l.split(" ")[0]}</span>${k === "orders" ? '<b class="nav-badge" data-new hidden>0</b>' : ""}</a>`).join("")}<button data-more><i class="ph ph-dots-three-outline"></i><span>More</span></button></nav>`;
  $(".gsearch").addEventListener("submit", (e) => { e.preventDefault(); const q = e.target.q.value.trim(); location.hash = "#/orders?q=" + encodeURIComponent(q); });
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-logout]")) dialog({ title: "Sign out of the CRM?", confirm: "Sign out" }).then((ok) => ok && sb.auth.signOut());
    if (e.target.closest("[data-more]")) document.body.classList.toggle("nav-open");
    if (e.target.closest(".sidebar a")) document.body.classList.remove("nav-open");
    if (document.body.classList.contains("nav-open") && !e.target.closest(".sidebar") && !e.target.closest("[data-more]")) document.body.classList.remove("nav-open");
  });
}

/* ---------- router ---------- */
let current = null;
export function route() {
  const h = location.hash.replace(/^#\/?/, "") || "dashboard";
  const [path, qs] = h.split("?"); const [page, id] = path.split("/");
  const params = Object.fromEntries(new URLSearchParams(qs || ""));
  const key = loaders[page] ? page : "dashboard";
  $$("[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === key));
  if (key === "orders") { state.newOrders = 0; badge(); }
  const view = $("#view");
  if (current?.unmount) current.unmount();
  view.innerHTML = `<div class="page-load"><div class="skel" style="height:40px;width:220px"></div><div class="skel" style="height:140px"></div><div class="skel" style="height:280px"></div></div>`;
  loaders[key]().then((m) => { current = m; return m.mount(view, { id, params }); }).catch((e) => {
    console.error(e); view.innerHTML = `<div class="empty-state"><i class="ph ph-warning-circle"></i><h2 class="h5">This page could not load</h2><p class="muted">${esc(e.message || e)}</p><button class="btn primary" onclick="location.reload()">Reload</button></div>`;
  });
  document.title = (NAV.find((n) => n[0] === key)?.[1] || "CRM") + " · Sip & Soul CRM";
}
function badge() { $$("[data-new]").forEach((b) => { b.hidden = !state.newOrders; b.textContent = state.newOrders; }); }

/* ---------- realtime: new orders + live refresh ---------- */
let channel;
function realtime() {
  if (channel) sb.removeChannel(channel);
  channel = sb.channel("orders-live")
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders" }, (p) => {
      chime(); toast(`New order ${p.new.order_number} from ${p.new.customer_name}`, "info");
      if (!location.hash.startsWith("#/orders")) { state.newOrders++; badge(); }
      document.dispatchEvent(new CustomEvent("crm:orders-changed", { detail: p }));
    })
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders" }, (p) => document.dispatchEvent(new CustomEvent("crm:orders-changed", { detail: p })))
    .subscribe((s) => $$(".live").forEach((l) => l.classList.toggle("on", s === "SUBSCRIBED")));
}

export async function loadSettings(force) {
  if (state.settings && !force) return state.settings;
  const { data } = await sb.from("settings").select("*").eq("id", 1).single();
  state.settings = data || {}; return state.settings;
}
export async function callFn(name, body) {
  const { data: { session } } = await sb.auth.getSession();
  const r = await fetch(`${CFG.supabaseUrl}/functions/v1/${name}`, { method: "POST", headers: { Authorization: `Bearer ${session?.access_token}`, apikey: CFG.supabaseAnonKey, "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.message || `Request failed (${r.status})`); return j;
}
export const websiteUrl = () => (state.settings?.website_url || CFG.websiteUrl || "").replace(/\/$/, "");
export const assetUrl = (u) => !u ? "" : /^https?:/.test(u) ? u : websiteUrl() + "/" + u.replace(/^\//, "");

/* ---------- boot ---------- */
let booted = false;
async function boot() {
  if (!sb) { document.body.className = "auth"; $("#root").innerHTML = `<main class="auth-wrap"><div class="auth-card"><img src="assets/logo-emerald.png" class="auth-logo" alt=""><h1 class="h4">Connect the CRM</h1><p class="muted">Open <b>config.js</b> and add your Supabase Project URL and anon key. See the setup guide, step 4.</p></div></main>`; return; }
  if (location.hash.includes("type=recovery")) return; // handled by PASSWORD_RECOVERY
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { booted = false; return authScreen(); }
  state.user = session.user;
  const { data: ok, error } = await sb.rpc("is_staff");
  if (error || !ok) {
    document.body.className = "auth";
    $("#root").innerHTML = `<main class="auth-wrap"><div class="auth-card"><img src="assets/logo-emerald.png" class="auth-logo" alt=""><h1 class="h4">No CRM access yet</h1><p class="muted">${esc(session.user.email)} is signed in but is not on the staff list. Run the staff access step from the setup guide, then reload.</p><button class="btn primary" onclick="location.reload()">Reload</button><button class="link" data-logout>Sign out</button></div></main>`;
    $("[data-logout]").onclick = () => sb.auth.signOut(); return;
  }
  if (booted) return; booted = true;
  await loadSettings();
  shell(); realtime(); route();
}
if (sb) sb.auth.onAuthStateChange((ev) => {
  if (ev === "PASSWORD_RECOVERY") authScreen("reset");
  if (ev === "SIGNED_OUT") { booted = false; authScreen(); }
  if (ev === "SIGNED_IN" && !booted) boot();
});
window.addEventListener("hashchange", () => booted && route());
boot();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
