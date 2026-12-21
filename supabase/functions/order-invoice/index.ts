// GET  ?t=<tracking token>  -> customer download (redirect to a short lived signed URL)
// POST { order_id, reissue?, reason? } with CRM session -> create or reissue, returns signed URL
import { admin, corsHeaders, json, staffUser } from "../_shared/common.ts";
import { issueInvoice } from "../_shared/issue-invoice.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  const db = admin();

  if (req.method === "GET") {
    const t = new URL(req.url).searchParams.get("t") || "";
    if (t.length < 32) return json(req, { message: "Invoice link is not valid." }, 404);
    let { data: path } = await db.rpc("invoice_path_for_token", { p_token: t });
    if (!path) {
      const { data: oid } = await db.rpc("order_id_for_token", { p_token: t });
      if (!oid) return json(req, { message: "This invoice link has expired." }, 404);
      try { path = (await issueInvoice(db, oid)).storage_path; } catch { return json(req, { message: "Invoice is being prepared. Please try again in a minute." }, 503); }
    }
    const { data: signed, error } = await db.storage.from("invoices").createSignedUrl(path, 600, { download: true });
    if (error) return json(req, { message: "Invoice is not available right now." }, 500);
    return new Response(null, { status: 302, headers: { ...corsHeaders(req), Location: signed.signedUrl } });
  }

  if (req.method === "POST") {
    const uid = await staffUser(req);
    if (!uid) return json(req, { message: "Not authorised." }, 401);
    const body = await req.json().catch(() => ({}));
    if (!body.order_id) return json(req, { message: "order_id is required." }, 400);
    try {
      const inv = await issueInvoice(db, body.order_id, { reissue: !!body.reissue, reason: body.reason || null, by: uid });
      const { data: signed } = await db.storage.from("invoices").createSignedUrl(inv.storage_path, 600);
      return json(req, { invoice_number: inv.invoice_number, url: signed?.signedUrl });
    } catch (e) {
      console.error(e);
      return json(req, { message: "Invoice could not be generated: " + (e as Error).message }, 500);
    }
  }
  return json(req, { message: "Method not allowed" }, 405);
});
