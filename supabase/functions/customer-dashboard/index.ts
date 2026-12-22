import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders, json } from "../_shared/common.ts";
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "GET") return json(req, { error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anon) return json(req, { error: "Server configuration missing" }, 500);
  const authorization = req.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return json(req, { error: "Sign in first" }, 401);
  const client = createClient(url, anon, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError || !auth.user || !auth.user.email_confirmed_at) return json(req, { error: "Verified sign-in required" }, 401);

  const { data: profile, error: pErr } = await client.from("customer_profiles")
    .select("username,customer_id").eq("user_id", auth.user.id).single();
  if (pErr || !profile) return json(req, { error: "Customer profile not found. Complete account setup first." }, 404);
  const cid = profile.customer_id;
  const [customer, orders, loyalty, ledger, rewards] = await Promise.all([
    client.from("customers").select("id,name,phone,email,created_at").eq("id", cid).single(),
    client.from("orders").select("id,order_number,status,fulfilment,payment_status,total,created_at,scheduled_for")
      .eq("account_user_id", auth.user.id).order("created_at", { ascending: false }).limit(100),
    client.from("loyalty_accounts").select("total_stamps,cycle_stamps,welcome_stamps,earned_stamps,rewards_generated,rewards_redeemed")
      .eq("customer_id", cid).maybeSingle(),
    client.from("loyalty_transactions").select("id,type,stamps,note,order_id,created_at,orders(order_number)")
      .eq("customer_id", cid).order("created_at", { ascending: false }).limit(100),
    client.from("rewards").select("id,status,description,generated_at,redeemed_at,discount_amount")
      .eq("customer_id", cid).order("generated_at", { ascending: false }).limit(50),
  ]);
  if ([customer, orders, loyalty, ledger, rewards].some(x => x.error)) return json(req, { error: "Could not retrieve account information." }, 500);
  return json(req, {
    profile: { username: profile.username, email: auth.user.email },
    customer: customer.data,
    orders: orders.data || [],
    loyalty: loyalty.data || { total_stamps: 0, cycle_stamps: 0, welcome_stamps: 0, earned_stamps: 0 },
    transactions: ledger.data || [],
    rewards: rewards.data || [],
  });
});
