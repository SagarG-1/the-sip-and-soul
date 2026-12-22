import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const CFG = window.SIPSOUL_CONFIG || {};
const root = document.getElementById("account-app");
if (!CFG.supabaseUrl || !CFG.supabaseAnonKey) {
  root.innerHTML = '<section class="empty-card"><h1>Account setup required</h1><p>Check the Supabase settings in assets/config.js.</p></section>';
  throw new Error("Supabase configuration missing");
}
const supabase = createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: window.sessionStorage }
});
const IDLE_MS = 30 * 60 * 1000;
let idleTimer = null;
let realtimeChannel = null;
let profileCache = null;
let lastActivity = Date.now();
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = n => "₹" + Number(n || 0).toLocaleString("en-IN", {maximumFractionDigits:2});
const date = v => v ? new Intl.DateTimeFormat("en-IN", {dateStyle:"medium", timeStyle:"short"}).format(new Date(v)) : "";
const statusNames = {NEW:"Order placed",CONFIRMED:"Confirmed",PREPARING:"Preparing",PACKED:"Ready",OUT_FOR_DELIVERY:"On the way",DELIVERED:"Delivered",CANCELLED:"Cancelled",ON_HOLD:"On hold"};

function setMessage(message, ok=false) {
  const el = root.querySelector("[data-message]");
  if (el) { el.textContent = message || ""; el.className = "message" + (ok ? " ok" : ""); }
}
function resetIdle() {
  lastActivity = Date.now();
  clearTimeout(idleTimer);
  idleTimer = setTimeout(async () => {
    await supabase.auth.signOut();
    showAuth("login", "You were signed out after 30 minutes of inactivity.");
  }, IDLE_MS);
}
["pointerdown","keydown","touchstart","scroll"].forEach(e => document.addEventListener(e, resetIdle, {passive:true}));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && Date.now() - lastActivity >= IDLE_MS) {
    supabase.auth.signOut().then(() => showAuth("login", "Your session expired. Please sign in again."));
  }
});

function showAuth(mode="login", notice="") {
  if (realtimeChannel) { supabase.removeChannel(realtimeChannel); realtimeChannel = null; }
  clearTimeout(idleTimer);
  const isSignup = mode === "signup", isClaim = mode === "claim", isForgot = mode === "forgot", isReset = mode === "reset";
  root.innerHTML = `
    <div class="auth-grid">
      <section class="auth-card">
        <p class="eyebrow">Sip & Soul · Customer account</p>
        <h1>${isSignup ? "Create your account" : isClaim ? "Complete your account" : isForgot ? "Reset your password" : isReset ? "Choose a new password" : "Welcome back"}</h1>
        <p class="muted">${isSignup ? "Create an account to keep your orders, tracking and rewards together." : isClaim ? "Your email is verified. Add your customer details to finish setting up your account." : isForgot ? "We'll email you a secure password-reset link." : isReset ? "Choose a strong password for your account." : "Sign in to see your order history and loyalty card."}</p>
        <form id="auth-form" data-mode="${mode}" novalidate>
          ${isSignup || isClaim ? `<div class="field"><label>Full name</label><input name="name" autocomplete="name" minlength="2" required></div>
            <div class="field"><label>Username</label><input name="username" autocomplete="username" minlength="3" maxlength="30" pattern="[A-Za-z0-9_.-]{3,30}" required><small>3–30 letters, numbers, dots, underscores or hyphens.</small></div>
            <div class="field"><label>Phone number</label><input name="phone" inputmode="numeric" autocomplete="tel" placeholder="10-digit Indian mobile" required></div>` : ""}
          ${!isReset && !isClaim ? `<div class="field"><label>Email address</label><input name="email" type="email" autocomplete="email" required></div>` : ""}
          ${!isForgot && !isClaim ? `<div class="field"><label>${isReset ? "New password" : "Password"}</label><input name="password" type="password" minlength="8" autocomplete="${isReset?"new-password":isSignup?"new-password":"current-password"}" required></div>` : ""}
          <p class="message" data-message>${esc(notice)}</p>
          <div class="actions"><button class="primary" type="submit">${isSignup?"Create account":isClaim?"Finish account setup":isForgot?"Send reset link":isReset?"Update password":"Sign in"}</button>
            ${!isReset && !isClaim ? `<button class="link-btn" type="button" data-mode="${isSignup?"login":isForgot?"login":"signup"}">${isSignup?"Already have an account? Sign in":isForgot?"Back to sign in":"Create account"}</button>` : ""}
            ${isClaim ? `<button class="link-btn" type="button" data-signout>Sign out</button>` : ""}</div>
        </form>
        ${mode === "login" ? `<button class="link-btn" type="button" data-mode="forgot">Forgot password?</button>` : ""}
      </section>
      <aside class="benefit"><div><p class="eyebrow" style="color:#F7B05A">Your Sip & Soul account</p><h2>Every order. Every stamp. All in one place.</h2><p>Follow your order from confirmation to delivery, check your stamp balance and revisit previous orders.</p></div><div><div class="big">7</div><p>Stamps to your complimentary beverage reward. Your current welcome and delivered-order stamp rules remain unchanged.</p></div></aside>
    </div>`;
  root.querySelectorAll("[data-mode]").forEach(b => b.addEventListener("click", () => showAuth(b.dataset.mode)));
  root.querySelector("[data-signout]")?.addEventListener("click", async () => { await supabase.auth.signOut(); showAuth("login"); });
  root.querySelector("#auth-form").addEventListener("submit", submitAuth);
}

async function submitAuth(e) {
  e.preventDefault();
  const form = e.currentTarget, data = new FormData(form), btn = form.querySelector("button[type=submit]");
  const mode = form.dataset.mode;
  btn.disabled = true;
  try {
    if (mode === "signup") {
      const email = String(data.get("email")).trim().toLowerCase();
      const { data: sign, error } = await supabase.auth.signUp({
        email, password: String(data.get("password")),
        options: {
          emailRedirectTo: location.origin + location.pathname,
          data: {
            customer_profile: {
              name: String(data.get("name") || "").trim(),
              username: String(data.get("username") || "").trim(),
              phone: String(data.get("phone") || "").trim()
            }
          }
        }
      });
      if (error) throw error;
      if (!sign.session) {
        showAuth("login", "Account created. Verify your email using the link we sent. Your customer details will be applied when you sign in.");
        return;
      }
      await callFunction("claim-customer-account", {
        name: data.get("name"), username: data.get("username"), phone: data.get("phone")
      });
      await loadDashboard();
    } else if (mode === "claim") {
      await callFunction("claim-customer-account", {
        name: data.get("name"), username: data.get("username"), phone: data.get("phone")
      });
      await loadDashboard();
    } else if (mode === "forgot") {
      const email = String(data.get("email")).trim().toLowerCase();
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + "?reset=1" });
      if (error) throw error;
      showAuth("login", "If that email is registered, a password-reset link has been sent. Check your inbox.");
    } else if (mode === "reset") {
      const { error } = await supabase.auth.updateUser({ password: String(data.get("password")) });
      if (error) throw error;
      await loadDashboard();
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: String(data.get("email")).trim().toLowerCase(), password: String(data.get("password")) });
      if (error) throw error;
      await loadDashboard();
    }
  } catch (err) {
    setMessage(err.message || "Something went wrong. Please try again.");
  } finally { btn.disabled = false; }
}

async function callFunction(name, body, method = "POST") {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Please sign in again.");
  const response = await fetch(`${CFG.supabaseUrl}/functions/v1/${name}`, {
    method, headers: { apikey: CFG.supabaseAnonKey, Authorization: `Bearer ${session.access_token}`, "Content-Type":"application/json" }, ...(method === "GET" ? {} : {body: JSON.stringify(body || {})})
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Request failed. Please try again.");
  return payload;
}

async function loadDashboard() {
  resetIdle();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return showAuth("login");
  root.innerHTML = `<section class="panel"><p class="eyebrow">My account</p><h1>Loading your orders and loyalty card…</h1></section>`;
  let data;
  try { data = await callFunction("customer-dashboard", null,"GET"); }
  catch (err) {
    if ((err.message || "").toLowerCase().includes("profile not found")) {
      const saved = session.user.user_metadata?.customer_profile;
      if (saved?.name && saved?.username && saved?.phone) {
        let profileCreated = false;
        try {
          await callFunction("claim-customer-account", saved);
          profileCreated = true;
          data = await callFunction("customer-dashboard", null, "GET");
        } catch (claimError) {
          if (profileCreated) {
            root.innerHTML = `<section class="empty-card"><h1>Your profile is ready, but we couldn't load your account yet.</h1><p>${esc(claimError.message)}</p><button class="primary" id="retry">Try again</button> <button class="secondary" id="logout">Sign out</button></section>`;
            root.querySelector("#retry").onclick = loadDashboard;
            root.querySelector("#logout").onclick = async()=>{await supabase.auth.signOut();showAuth("login");};
            return;
          }
          showAuth("claim", `${claimError.message || "We couldn't finish setting up your customer profile."} Your signup details are still available; edit them below if needed.`);
          const form = root.querySelector("#auth-form");
          if (form) {
            form.elements.name.value = saved.name;
            form.elements.username.value = saved.username;
            form.elements.phone.value = saved.phone;
          }
          return;
        }
      } else {
        showAuth("claim", "Your email is verified. Complete your customer profile to finish setting up your account.");
        return;
      }
    } else {
      root.innerHTML = `<section class="empty-card"><h1>We couldn't load your account</h1><p>${esc(err.message)}</p><button class="primary" id="retry">Try again</button> <button class="secondary" id="logout">Sign out</button></section>`;
      root.querySelector("#retry").onclick = loadDashboard;
      root.querySelector("#logout").onclick = async()=>{await supabase.auth.signOut();showAuth("login");};
      return;
    }
  }
  profileCache = data;
  renderDashboard(data);
  subscribe(data, session.user.id);
}

function renderDashboard(d) {
  const l = d.loyalty || {}, threshold = 7, stamps = Number(l.cycle_stamps || 0);
  const active = (d.orders || []).filter(o => !["DELIVERED","CANCELLED"].includes(o.status));
  const latest = active[0];
  const orderCards = (d.orders || []).map(o => `<article class="order-card"><div><p class="eyebrow">${esc(o.order_number)}</p><h3>${esc(statusNames[o.status] || o.status)}</h3><p class="muted" style="font-size:12px">${date(o.created_at)} · ${esc(o.fulfilment)}</p></div><div style="text-align:right"><b>${money(o.total)}</b><br><span class="status-pill">${esc(o.payment_status)}</span></div><div style="grid-column:1/-1"><div class="timeline">${["NEW","CONFIRMED","PREPARING",...(o.fulfilment === "DELIVERY"?["PACKED","OUT_FOR_DELIVERY"]:["PACKED"]),"DELIVERED"].map((st,i)=>{const seq=["NEW","CONFIRMED","PREPARING",...(o.fulfilment === "DELIVERY"?["PACKED","OUT_FOR_DELIVERY"]:["PACKED"]),"DELIVERED"]; const current=seq.indexOf(o.status);return `<div class="timeline-step ${i<current?"done":i===current?"current":""}">${statusNames[st]}</div>`;}).join("")}</div></div></article>`).join("");
  root.innerHTML = `
    <header class="dashboard-head"><div><p class="eyebrow">Customer account</p><h1>Hello, ${esc(d.customer?.name || d.profile?.username || "there")}</h1><p class="muted">@${esc(d.profile?.username || "")} · ${esc(d.customer?.phone || "")}</p></div><button class="secondary" id="logout">Sign out</button></header>
    <div class="top-grid">
      <section class="loyalty-card"><p class="eyebrow">Your loyalty card</p><div class="loyalty-balance">${stamps}<small style="font-size:15px"> / ${threshold} stamps</small></div><div class="stamp-row">${Array.from({length:threshold},(_,i)=>`<span class="stamp ${i<stamps?"on":""}"><i class="ph ph-check"></i></span>`).join("")}</div><p class="muted" style="font-size:12px">${Math.max(0,threshold-stamps)} more stamp${threshold-stamps===1?"":"s"} until your next complimentary beverage.</p></section>
      <section class="panel"><p class="eyebrow">Account summary</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:18px"><div><b style="font-size:28px">${(d.orders||[]).length}</b><p class="muted" style="font-size:12px">Orders</p></div><div><b style="font-size:28px">${(d.rewards||[]).filter(r=>r.status==="AVAILABLE").length}</b><p class="muted" style="font-size:12px">Available rewards</p></div></div><p class="muted" style="font-size:12px;margin-top:18px">Welcome stamps: ${Number(l.welcome_stamps||0)} · Earned stamps: ${Number(l.earned_stamps||0)}</p></section>
    </div>
    ${latest ? `<div class="section-head"><h2>Live order</h2><span class="status-pill">${esc(statusNames[latest.status]||latest.status)}</span></div><section class="panel"><h3>${esc(latest.order_number)}</h3><p class="muted" style="font-size:12px">${date(latest.created_at)} · ${money(latest.total)}</p><div class="timeline">${["NEW","CONFIRMED","PREPARING",...(latest.fulfilment === "DELIVERY"?["PACKED","OUT_FOR_DELIVERY"]:["PACKED"]),"DELIVERED"].map(st=>`<div class="timeline-step ${["NEW","CONFIRMED","PREPARING","PACKED","OUT_FOR_DELIVERY","DELIVERED"].indexOf(st)<["NEW","CONFIRMED","PREPARING","PACKED","OUT_FOR_DELIVERY","DELIVERED"].indexOf(latest.status)?"done":st===latest.status?"current":""}">${statusNames[st]}</div>`).join("")}</div><p class="muted" style="font-size:12px">This account updates automatically when the CRM changes your order status.</p></section>` : ""}
    <div class="section-head"><h2>Order history</h2><span class="muted" style="font-size:12px">${(d.orders||[]).length} orders</span></div>
    <section class="order-list">${orderCards || `<div class="empty-card">Your account is ready. Your next order will appear here.</div>`}</section>
    <div class="section-head"><h2>Rewards &amp; activity</h2></div><section class="panel"><h3>Stamp history</h3><ul class="ledger">${(d.transactions||[]).map(t=>`<li><span><b>${esc(t.type.replaceAll("_"," "))}</b><br><span class="muted">${esc(t.note||"")}</span></span><b>${t.stamps>0?"+":""}${t.stamps}</b></li>`).join("") || `<li>No loyalty activity yet.</li>`}</ul><h3 style="margin-top:16px">Available rewards</h3>${(d.rewards||[]).filter(r=>r.status==="AVAILABLE").map(r=>`<p style="padding:10px 0">🎁 ${esc(r.description)}</p>`).join("") || `<p class="muted" style="font-size:13px">No rewards available yet. Keep collecting stamps.</p>`}</section>`;
  root.querySelector("#logout").onclick = async()=>{clearTimeout(idleTimer);await supabase.auth.signOut();showAuth("login","You have signed out.");};
}

function subscribe(d, userId) {
  if (realtimeChannel) supabase.removeChannel(realtimeChannel);
  const customerId = d.customer?.id;
  let ch = supabase.channel(`customer-dashboard-${userId}`)
    .on("postgres_changes",{event:"*",schema:"public",table:"orders",filter:`account_user_id=eq.${userId}`},()=>loadDashboard())
    .on("postgres_changes",{event:"*",schema:"public",table:"loyalty_accounts",filter:`customer_id=eq.${customerId}`},()=>loadDashboard());
  // Per-order history subscriptions let the customer see CRM timeline changes immediately.
  (d.orders||[]).slice(0,25).forEach(o=>{
    ch=ch.on("postgres_changes",{event:"INSERT",schema:"public",table:"order_status_history",filter:`order_id=eq.${o.id}`},()=>loadDashboard());
  });
  realtimeChannel=ch.subscribe();
}

supabase.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_OUT") { showAuth("login"); }
  if (event === "PASSWORD_RECOVERY") showAuth("reset");
});
(async()=>{
  const {data:{session}}=await supabase.auth.getSession();
  if (new URLSearchParams(location.search).get("reset")==="1") return showAuth("reset");
  if (session) return loadDashboard();
  showAuth("login");
})();
