import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGINS") || "https://www.thesipandsoul.com",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ error: "Server configuration missing" }, 500);

  const authorization = req.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return json({ error: "Sign in first" }, 401);
  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  const user = authData.user;
  if (authError || !user) return json({ error: "Invalid session" }, 401);
  if (!user.email || !user.email_confirmed_at) return json({ error: "Verify your email before creating your customer profile." }, 403);

  let body: { name?: string; phone?: string; username?: string };
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const name = String(body.name || "").trim();
  const phone = String(body.phone || "").replace(/\D/g, "");
  const username = String(body.username || "").trim();
  if (name.length < 2 || name.length > 80) return json({ error: "Enter your name." }, 422);
  if (!/^[6-9]\d{9}$/.test(phone)) return json({ error: "Enter a valid Indian mobile number." }, 422);
  if (!/^[A-Za-z0-9_.-]{3,30}$/.test(username)) return json({ error: "Username must be 3–30 characters: letters, numbers, dot, underscore or hyphen." }, 422);

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: existing } = await admin.from("customer_profiles").select("user_id").eq("user_id", user.id).maybeSingle();
  if (existing) return json({ error: "Your customer profile is already configured." }, 409);

  const { data, error } = await admin.rpc("create_customer_account_profile", {
    p_user_id: user.id, p_name: name, p_phone: "+91" + phone,
    p_username: username, p_email: user.email.toLowerCase(),
  });
  if (error) {
    const message = error.message.includes("EXISTING_CUSTOMER_REQUIRES_STAFF_VERIFICATION")
      ? "This phone number already has guest-order records. Please contact Sip & Soul to verify and link your previous orders."
      : error.message.includes("USERNAME_OR_PHONE_ALREADY_USED")
        ? "That username or phone number is already registered."
        : "We could not complete your profile. Please try again or contact Sip & Soul.";
    return json({ error: message }, 409);
  }
  return json({ success: true, profile: data });
});
