-- Sip & Soul: Auth-linked customer accounts (additive migration)
-- Existing guest checkout, customers table, stamp cycle and CRM remain compatible.
-- Apply only after taking a database backup and reviewing the current schema.

begin;

-- One Auth user maps to one existing Sip & Soul customer record.
create table if not exists public.customer_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  customer_id uuid not null unique references public.customers(id) on delete restrict,
  username text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customer_profiles_username_format
    check (username ~ '^[A-Za-z0-9_.-]{3,30}$')
);
create unique index if not exists uq_customer_profiles_username_ci
  on public.customer_profiles (lower(username));

-- Keep the legacy customer_id used by CRM, but add the Auth identity to orders.
alter table public.orders
  add column if not exists account_user_id uuid references auth.users(id) on delete set null;
create index if not exists idx_orders_account_user_created
  on public.orders(account_user_id, created_at desc)
  where account_user_id is not null;

-- Manual ownership-verification audit trail for historic guest-order claims.
create table if not exists public.customer_order_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  verification_method text not null check (verification_method in ('STAFF_VERIFIED')),
  verified_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(user_id, customer_id)
);

create or replace function public.touch_customer_profile()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists trg_customer_profiles_updated on public.customer_profiles;
create trigger trg_customer_profiles_updated before update on public.customer_profiles
for each row execute function public.touch_customer_profile();

create or replace function public.current_customer_id()
returns uuid language sql stable security definer
set search_path = public, pg_temp
as $$
  select cp.customer_id from public.customer_profiles cp where cp.user_id = auth.uid()
$$;
revoke all on function public.current_customer_id() from public, anon;
grant execute on function public.current_customer_id() to authenticated;

-- RLS on the two new tables.
alter table public.customer_profiles enable row level security;
alter table public.customer_order_claims enable row level security;

drop policy if exists customer_profile_read_self on public.customer_profiles;
create policy customer_profile_read_self on public.customer_profiles
for select to authenticated using (user_id = (select auth.uid()) or public.is_staff());

drop policy if exists customer_profile_staff_all on public.customer_profiles;
create policy customer_profile_staff_all on public.customer_profiles
for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists customer_claim_read_self on public.customer_order_claims;
create policy customer_claim_read_self on public.customer_order_claims
for select to authenticated using (user_id = (select auth.uid()) or public.is_staff());

-- Customer-facing reads. Existing staff_all policies remain in place for CRM staff.
drop policy if exists customer_orders_read_self on public.orders;
create policy customer_orders_read_self on public.orders
for select to authenticated using (account_user_id = (select auth.uid()));

drop policy if exists customer_items_read_self on public.order_items;
create policy customer_items_read_self on public.order_items
for select to authenticated using (exists (
  select 1 from public.orders o where o.id = order_items.order_id
  and o.account_user_id = (select auth.uid())
));

drop policy if exists customer_status_history_read_self on public.order_status_history;
create policy customer_status_history_read_self on public.order_status_history
for select to authenticated using (exists (
  select 1 from public.orders o where o.id = order_status_history.order_id
  and o.account_user_id = (select auth.uid())
));

drop policy if exists customer_record_read_self on public.customers;
create policy customer_record_read_self on public.customers
for select to authenticated using (id = (select public.current_customer_id()));

drop policy if exists customer_loyalty_read_self on public.loyalty_accounts;
create policy customer_loyalty_read_self on public.loyalty_accounts
for select to authenticated using (customer_id = (select public.current_customer_id()));

drop policy if exists customer_loyalty_tx_read_self on public.loyalty_transactions;
create policy customer_loyalty_tx_read_self on public.loyalty_transactions
for select to authenticated using (customer_id = (select public.current_customer_id()));

drop policy if exists customer_rewards_read_self on public.rewards;
create policy customer_rewards_read_self on public.rewards
for select to authenticated using (customer_id = (select public.current_customer_id()));

drop policy if exists customer_addresses_read_self on public.customer_addresses;
create policy customer_addresses_read_self on public.customer_addresses
for select to authenticated using (customer_id = (select public.current_customer_id()));

-- Explicitly prevent all direct customer-browser business-data writes.
revoke insert, update, delete on public.customer_profiles from anon, authenticated;
revoke insert, update, delete on public.customer_order_claims from anon, authenticated;
revoke insert, update, delete on public.customers from anon, authenticated;
revoke insert, update, delete on public.customer_addresses from anon, authenticated;
revoke insert, update, delete on public.orders from anon, authenticated;
revoke insert, update, delete on public.order_items from anon, authenticated;
revoke insert, update, delete on public.order_status_history from anon, authenticated;
revoke insert, update, delete on public.loyalty_accounts from anon, authenticated;
revoke insert, update, delete on public.loyalty_transactions from anon, authenticated;
revoke insert, update, delete on public.rewards from anon, authenticated;

-- The CRM already receives orders. Add status history + loyalty data for the signed-in customer site.
do $$ begin alter publication supabase_realtime add table public.order_status_history;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.loyalty_accounts;
exception when duplicate_object then null; when undefined_object then null; end $$;

commit;

-- IMPORTANT: accounts created after this migration are linked via claim-customer-account.
-- Historic guest orders require a staff-assisted verification and explicit claim RPC/API.
