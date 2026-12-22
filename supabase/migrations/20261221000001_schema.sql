-- =====================================================================
-- thé Sip & Soul : core schema (orders, menu, customers, loyalty, invoices)
-- Run once on a fresh Supabase project (SQL editor or `supabase db push`).
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- enums ----------
do $$ begin create type order_status as enum ('NEW','CONFIRMED','PREPARING','PACKED','OUT_FOR_DELIVERY','DELIVERED','CANCELLED','ON_HOLD'); exception when duplicate_object then null; end $$;
do $$ begin create type payment_status as enum ('PENDING','PAID','FAILED','REFUNDED'); exception when duplicate_object then null; end $$;
do $$ begin create type payment_method as enum ('UPI','COD'); exception when duplicate_object then null; end $$;
do $$ begin create type fulfilment_type as enum ('DELIVERY','PICKUP'); exception when duplicate_object then null; end $$;
do $$ begin create type availability_status as enum ('AVAILABLE','OUT_OF_STOCK','TEMP_UNAVAILABLE','SCHEDULED'); exception when duplicate_object then null; end $$;
do $$ begin create type diet_type as enum ('VEG','EGG','VEGAN','OTHER'); exception when duplicate_object then null; end $$;
do $$ begin create type loyalty_txn_type as enum ('WELCOME','ORDER','REFUND_REVERSAL','MANUAL'); exception when duplicate_object then null; end $$;
do $$ begin create type reward_status as enum ('AVAILABLE','REDEEMED','VOID'); exception when duplicate_object then null; end $$;
do $$ begin create type notification_status as enum ('PENDING','SENT','FAILED','SKIPPED'); exception when duplicate_object then null; end $$;

-- ---------- helpers ----------
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

-- ---------- staff ----------
create table if not exists staff_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff_profiles where user_id = auth.uid() and is_active);
$$;

-- ---------- settings (single row) ----------
create table if not exists settings (
  id int primary key default 1 check (id = 1),
  business_name text not null default 'thé Sip & Soul',
  tagline text default 'Nourish What Matters',
  phone text, whatsapp text, email text,
  address_line text, city text, state text, pincode text,
  website_url text, logo_url text,
  timezone text not null default 'Asia/Kolkata',
  open_time time not null default '10:00',
  close_time time not null default '21:00',
  pickup_enabled boolean not null default true,
  delivery_enabled boolean not null default true,
  delivery_fee numeric(10,2) not null default 0 check (delivery_fee >= 0),
  free_delivery_above numeric(10,2) check (free_delivery_above is null or free_delivery_above >= 0),
  min_order_amount numeric(10,2) not null default 0 check (min_order_amount >= 0),
  delivery_pincodes text[] not null default '{}',          -- empty = accept any pincode
  delivery_note text,
  upi_enabled boolean not null default true,
  cod_enabled boolean not null default true,
  upi_id text, upi_payee_name text, upi_qr_url text,
  payment_instructions text,
  tax_enabled boolean not null default false,
  tax_label text not null default 'GST',
  tax_rate numeric(5,2) not null default 0 check (tax_rate >= 0 and tax_rate <= 40),
  prices_include_tax boolean not null default true,
  gstin text, fssai_number text,
  order_prefix text not null default 'SS',
  invoice_prefix text not null default 'INV',
  invoice_next int not null default 1 check (invoice_next > 0),
  invoice_terms text default 'Items are prepared fresh to order. Please check your order at pickup or delivery. For any issue, contact us within 2 hours with your order number.',
  welcome_stamps int not null default 2 check (welcome_stamps >= 0),
  stamps_per_order int not null default 1 check (stamps_per_order >= 0),
  reward_threshold int not null default 7 check (reward_threshold > 0),
  reward_description text not null default 'One free beverage of your choice',
  show_unavailable_products boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into settings (id) values (1) on conflict do nothing;
drop trigger if exists trg_settings_upd on settings;
create trigger trg_settings_upd before update on settings for each row execute function set_updated_at();

-- ---------- menu ----------
create table if not exists product_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  image_url text,
  is_drink boolean not null default true,      -- drinks accept add ons and loyalty beverage rewards
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references product_categories(id),
  name text not null check (length(name) between 2 and 120),
  slug text not null unique,
  description text,
  image_url text,
  price numeric(10,2) not null check (price >= 0),
  original_price numeric(10,2) check (original_price is null or original_price >= 0),
  size_label text,
  diet diet_type not null default 'VEG',
  ingredients text, allergens text, prep_notes text,
  sort_order int not null default 0,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  availability availability_status not null default 'AVAILABLE',
  schedule jsonb,                                 -- {"days":[1..7], "from":"10:00", "to":"14:00"}
  track_inventory boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_products_cat on products(category_id, sort_order);
create table if not exists product_inventory (
  product_id uuid primary key references products(id) on delete cascade,
  quantity int not null default 0 check (quantity >= 0),
  low_stock_threshold int not null default 5 check (low_stock_threshold >= 0),
  updated_at timestamptz not null default now()
);
create table if not exists addons (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric(10,2) not null check (price >= 0),
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists availability_log (
  id bigserial primary key,
  product_id uuid not null references products(id) on delete cascade,
  from_status availability_status, to_status availability_status not null,
  changed_by uuid, created_at timestamptz not null default now()
);
create or replace function log_availability() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.availability is distinct from old.availability then
    insert into availability_log(product_id, from_status, to_status, changed_by) values (new.id, old.availability, new.availability, auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists trg_products_upd on products;
create trigger trg_products_upd before update on products for each row execute function set_updated_at();
drop trigger if exists trg_products_av on products;
create trigger trg_products_av after update on products for each row execute function log_availability();
drop trigger if exists trg_cats_upd on product_categories;
create trigger trg_cats_upd before update on product_categories for each row execute function set_updated_at();

-- ---------- customers ----------
create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique check (phone ~ '^\+91[6-9][0-9]{9}$'),
  email text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists trg_customers_upd on customers;
create trigger trg_customers_upd before update on customers for each row execute function set_updated_at();
create table if not exists customer_addresses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id) on delete cascade,
  line1 text not null, area text, landmark text, city text, pincode text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  unique (customer_id, line1, pincode)
);
create table if not exists customer_consents (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id) on delete cascade,
  consent_type text not null default 'MARKETING_WHATSAPP',
  granted boolean not null,
  source text not null default 'WEBSITE_CHECKOUT',
  created_at timestamptz not null default now()
);

-- ---------- orders ----------
create sequence if not exists order_seq;
create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid not null references customers(id),
  fulfilment fulfilment_type not null,
  status order_status not null default 'NEW',
  hold_from order_status,
  payment_method payment_method not null,
  payment_status payment_status not null default 'PENDING',
  scheduled_for timestamptz,                         -- null = as soon as possible
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  delivery_address jsonb,                            -- {line1, area, landmark, city, pincode}
  instructions text,
  subtotal numeric(10,2) not null,
  discount numeric(10,2) not null default 0,
  delivery_fee numeric(10,2) not null default 0,
  tax_amount numeric(10,2) not null default 0,
  tax_inclusive boolean not null default true,
  total numeric(10,2) not null,
  reward_id uuid,
  tracking_token text not null unique,
  tracking_revoked_at timestamptz,
  idempotency_key text unique,
  source text not null default 'WEBSITE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_orders_created on orders(created_at desc);
create index if not exists idx_orders_status on orders(status);
create index if not exists idx_orders_customer on orders(customer_id);
drop trigger if exists trg_orders_upd on orders;
create trigger trg_orders_upd before update on orders for each row execute function set_updated_at();

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id),
  product_name text not null,
  category_name text,
  is_drink boolean not null default false,
  base_price numeric(10,2) not null,
  addons jsonb not null default '[]',               -- [{name, price}]
  sweetness text,
  unit_price numeric(10,2) not null,
  quantity int not null check (quantity between 1 and 50),
  line_total numeric(10,2) not null
);
create index if not exists idx_items_order on order_items(order_id);
create index if not exists idx_items_product on order_items(product_id);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders(id) on delete cascade,
  method payment_method not null,
  amount numeric(10,2) not null,
  status payment_status not null default 'PENDING',
  reference text,
  verified_by uuid, verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists order_status_history (
  id bigserial primary key,
  order_id uuid not null references orders(id) on delete cascade,
  from_status order_status,
  to_status order_status not null,
  changed_by uuid,
  changed_by_email text,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists idx_hist_order on order_status_history(order_id, created_at);

-- ---------- loyalty ----------
create table if not exists loyalty_accounts (
  customer_id uuid primary key references customers(id) on delete cascade,
  total_stamps int not null default 0,       -- lifetime stamps
  cycle_stamps int not null default 0,       -- progress toward next reward
  welcome_stamps int not null default 0,
  earned_stamps int not null default 0,
  rewards_generated int not null default 0,
  rewards_redeemed int not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists loyalty_transactions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id) on delete cascade,
  order_id uuid references orders(id),
  type loyalty_txn_type not null,
  stamps int not null,
  note text,
  created_by uuid,
  created_at timestamptz not null default now()
);
create unique index if not exists uq_loyalty_order_type on loyalty_transactions(order_id, type) where order_id is not null;
create unique index if not exists uq_loyalty_welcome on loyalty_transactions(customer_id) where type = 'WELCOME';
create table if not exists rewards (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id) on delete cascade,
  status reward_status not null default 'AVAILABLE',
  description text not null,
  generated_at timestamptz not null default now(),
  redeemed_at timestamptz,
  redeemed_order_id uuid references orders(id),
  redeemed_by uuid,
  discount_amount numeric(10,2)
);
create index if not exists idx_rewards_customer on rewards(customer_id, status);
alter table orders drop constraint if exists fk_orders_reward;
alter table orders add constraint fk_orders_reward foreign key (reward_id) references rewards(id);

-- ---------- invoices ----------
create table if not exists invoices (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  invoice_number text not null unique,
  version int not null default 1,
  is_current boolean not null default true,
  storage_path text,
  total numeric(10,2) not null,
  reason text,
  issued_by uuid,
  issued_at timestamptz not null default now(),
  unique (order_id, version)
);
create unique index if not exists uq_invoice_current on invoices(order_id) where is_current;

-- ---------- notifications ----------
create table if not exists notification_queue (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references orders(id) on delete cascade,
  customer_id uuid references customers(id) on delete cascade,
  type text not null,
  channel text not null default 'WHATSAPP',
  recipient text not null,
  message text not null,
  payload jsonb not null default '{}',
  status notification_status not null default 'PENDING',
  retry_count int not null default 0,
  error text,
  dedupe_key text unique,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists idx_notif_status on notification_queue(status, created_at);

-- ---------- abuse protection ----------
create table if not exists rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits int not null default 0
);
