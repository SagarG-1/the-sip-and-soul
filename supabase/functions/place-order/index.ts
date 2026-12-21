// Public endpoint: validates and creates a guest order, issues the invoice, sends the thank you message.
import { admin, corsHeaders, json, sha256 } from "../_shared/common.ts";
import { issueInvoice } from "../_shared/issue-invoice.ts";
import { processQueue } from "../_shared/notify.ts";

const MESSAGES: Record<string, string> = {
  INVALID_NAME: "Please enter your name.",
  INVALID_PHONE: "Please enter a valid 10 digit Indian mobile number.",
  INVALID_EMAIL: "Please check your email address.",
  INVALID_FULFILMENT: "Please choose pickup or delivery.",
  PICKUP_DISABLED: "Pickup is not available right now.",
  DELIVERY_DISABLED: "Delivery is not available right now. Please choose pickup.",
  INVALID_PAYMENT_METHOD: "Please choose a payment method.",
  UPI_DISABLED: "UPI is not available right now. Please choose cash.",
  COD_DISABLED: "Cash payment is not available right now. Please pay by UPI.",
  INVALID_ADDRESS: "Please enter your full delivery address.",
  INVALID_PINCODE: "Please enter a valid 6 digit pincode.",
  OUTSIDE_DELIVERY_AREA: "Sorry, we do not deliver to this pincode yet. You can choose pickup instead.",
  INVALID_TIME: "Please choose a valid time within the next 7 days.",
  OUTSIDE_HOURS: "Please choose a time within our opening hours.",
  EMPTY_CART: "Your order is empty.",
  TOO_MANY_ITEMS: "That is a large order. Please call us to place it.",
  INVALID_QUANTITY: "Please check the item quantities.",
  PRODUCT_UNAVAILABLE: "is no longer available. Please remove it and try again.",
  INSUFFICIENT_STOCK: "has run out. Please remove it and try again.",
  ADDONS_NOT_ALLOWED: "cannot have add ons.",
  ADDON_UNAVAILABLE: "An add on you chose is no longer available. Please update your order.",
  BELOW_MINIMUM: "Your order is below our minimum order amount of ₹",
};

function friendly(raw: string) {
  const [code, detail] = String(raw || "").split(":");
  const m = MESSAGES[code];
  if (!m) return { code: "SERVER_ERROR", message: "We could not place your order. Please try again or call us." };
  if (code === "PRODUCT_UNAVAILABLE" || code === "INSUFFICIENT_STOCK" || code === "ADDONS_NOT_ALLOWED") return { code, message: `${detail || "An item"} ${m}`, item: detail };
  if (code === "BELOW_MINIMUM") return { code, message: m + (detail || "") + "." };
  return { code, message: m };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);
  const db = admin();
  let body: any;
  try { body = await req.json(); } catch { return json(req, { code: "BAD_REQUEST", message: "Invalid request." }, 400); }

  // anti abuse: honeypot, optional Turnstile, rate limits
  if (body.company) return json(req, { code: "BAD_REQUEST", message: "Invalid request." }, 400);
  const turnstile = Deno.env.get("TURNSTILE_SECRET");
  if (turnstile) {
    const fd = new FormData(); fd.append("secret", turnstile); fd.append("response", String(body.captcha_token || ""));
    const v = await (await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: fd })).json();
    if (!v.success) return json(req, { code: "CAPTCHA", message: "Please complete the security check and try again." }, 400);
  }
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const ipKey = "ip:" + (await sha256(ip));
  const phoneKey = "ph:" + (await sha256(String(body.phone || "").replace(/\D/g, "").slice(-10)));
  for (const [key, max] of [[ipKey, 8], [phoneKey, 5]] as const) {
    const { data: ok } = await db.rpc("hit_rate_limit", { p_key: key, p_max: max, p_window_seconds: 600 });
    if (ok === false) return json(req, { code: "RATE_LIMITED", message: "Too many orders in a short time. Please wait a few minutes or call us." }, 429);
  }

  const payload = {
    idempotency_key: String(body.idempotency_key || "").slice(0, 80),
    name: body.name, phone: body.phone, email: body.email,
    fulfilment: body.fulfilment, payment_method: body.payment_method,
    scheduled_for: body.scheduled_for || null,
    address: body.address || null, instructions: body.instructions || null,
    marketing_consent: body.marketing_consent === true,
    items: Array.isArray(body.items) ? body.items.slice(0, 40).map((i: any) => ({
      product_id: i.product_id, quantity: i.quantity, sweetness: i.sweetness || null,
      addon_ids: Array.isArray(i.addon_ids) ? i.addon_ids.slice(0, 10) : [],
    })) : [],
  };

  const { data: order, error } = await db.rpc("create_order", { p: payload });
  if (error) {
    const f = friendly(error.message);
    if (f.code === "SERVER_ERROR") console.error("create_order failed", error);
    return json(req, f, f.code === "SERVER_ERROR" ? 500 : 422);
  }

  // invoice + thank you message never block the order itself
  let invoiceReady = false;
  try { await issueInvoice(db, order.order_id); invoiceReady = true; } catch (e) { console.error("invoice failed", e); }
  try { await processQueue(db, 10); } catch (e) { console.error("notify failed", e); }

  const { order_id, ...pub } = order;
  return json(req, { ...pub, invoice_ready: invoiceReady });
});
