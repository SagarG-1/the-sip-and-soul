// Sends pending customer messages. Called by the CRM after a status change, by a Database Webhook
// on notification_queue inserts, or by a cron job (header x-cron-secret: CRON_SECRET).
import { admin, corsHeaders, json, staffUser } from "../_shared/common.ts";
import { processQueue } from "../_shared/notify.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  const cron = Deno.env.get("CRON_SECRET");
  const viaCron = cron && req.headers.get("x-cron-secret") === cron;
  if (!viaCron && !(await staffUser(req))) return json(req, { message: "Not authorised." }, 401);
  try {
    const results = await processQueue(admin(), 25);
    return json(req, { processed: results.length, results });
  } catch (e) {
    return json(req, { message: (e as Error).message }, 500);
  }
});
