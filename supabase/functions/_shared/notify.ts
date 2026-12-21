import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

/**
 * Sends queued customer messages.
 * WhatsApp: official WhatsApp Business Cloud API (Meta). Set WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID.
 *   Messages to customers who have not messaged you in the last 24 hours must use an approved template:
 *   set WHATSAPP_TEMPLATE (e.g. "order_update") whose body is "{{1}}", plus WHATSAPP_TEMPLATE_LANG (default "en").
 * Email (optional fallback): set RESEND_API_KEY and EMAIL_FROM; used when the customer gave an email.
 * With no provider configured, messages are marked SKIPPED and the CRM shows a one tap "Send on WhatsApp" button.
 */
export async function processQueue(db: SupabaseClient, limit = 20) {
  const { data: rows, error } = await db.rpc("claim_notifications", { p_limit: limit });
  if (error) throw error;
  const token = Deno.env.get("WHATSAPP_TOKEN");
  const phoneId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");
  const template = Deno.env.get("WHATSAPP_TEMPLATE");
  const lang = Deno.env.get("WHATSAPP_TEMPLATE_LANG") || "en";
  const resend = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("EMAIL_FROM");
  const results: { id: string; status: string; error?: string }[] = [];

  for (const n of rows || []) {
    let sent = false; let err = "";
    if (token && phoneId) {
      const to = String(n.recipient).replace(/\D/g, "");
      const body = template
        ? { messaging_product: "whatsapp", to, type: "template", template: { name: template, language: { code: lang }, components: [{ type: "body", parameters: [{ type: "text", text: n.message.slice(0, 1000) }] }] } }
        : { messaging_product: "whatsapp", to, type: "text", text: { body: n.message, preview_url: true } };
      try {
        const r = await fetch(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
          method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body),
        });
        if (r.ok) sent = true; else err = `WhatsApp ${r.status}: ${(await r.text()).slice(0, 300)}`;
      } catch (e) { err = `WhatsApp: ${(e as Error).message}`; }
    }
    const email = n.payload?.email;
    if (resend && from && email) {
      try {
        const r = await fetch("https://api.resend.com/emails", {
          method: "POST", headers: { Authorization: `Bearer ${resend}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from, to: [email], subject: `Order ${n.payload?.order_number || ""} update from thé Sip & Soul`.trim(), text: n.message }),
        });
        if (r.ok) sent = true; else err = (err ? err + " | " : "") + `Email ${r.status}`;
      } catch (e) { err = (err ? err + " | " : "") + `Email: ${(e as Error).message}`; }
    }
    const status = sent ? "SENT" : (!token && !(resend && from && email)) ? "SKIPPED" : "FAILED";
    await db.rpc("mark_notification", { p_id: n.id, p_status: status, p_error: sent ? null : (err || "No messaging provider configured") });
    results.push({ id: n.id, status, error: err || undefined });
  }
  return results;
}
