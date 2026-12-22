-- =====================================================================
-- thé Sip & Soul : business logic (orders, status flow, loyalty, invoices,
-- notifications, tracking, dashboard). All money maths happens here.
-- =====================================================================

-- ---------- utilities ----------
create or replace function normalize_phone(p text) returns text
language plpgsql immutable as $$
declare d text := regexp_replace(coalesce(p,''), '\D', '', 'g');
begin
  if length(d) = 12 and left(d,2) = '91' then d := right(d,10);
  elsif length(d) = 11 and left(d,1) = '0' then d := right(d,10);
  end if;
  if d ~ '^[6-9][0-9]{9}$' then return '+91' || d; end if;
  return null;
end $$;

create or replace function money_fmt(n numeric) returns text language sql immutable as $$
  select '₹' || to_char(coalesce(n,0), 'FM99,99,99,990.00');
$$;

-- is a product orderable right now?
create or replace function product_orderable(p_product uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare pr products; c product_categories; inv product_inventory; s settings; loc timestamp; d int;
begin
  select * into pr from products where id = p_product;
  if not found or not pr.is_active then return false; end if;
  select * into c from product_categories where id = pr.category_id;
  if not c.is_active then return false; end if;
  if pr.availability = 'AVAILABLE' then null;
  elsif pr.availability = 'SCHEDULED' then
    select * into s from settings where id = 1;
    loc := now() at time zone s.timezone;
    d := extract(isodow from loc)::int;
    if pr.schedule is null then return false; end if;
    if pr.schedule ? 'days' and not (pr.schedule->'days' @> to_jsonb(d)) then return false; end if;
    if pr.schedule ? 'from' and loc::time < (pr.schedule->>'from')::time then return false; end if;
    if pr.schedule ? 'to' and loc::time > (pr.schedule->>'to')::time then return false; end if;
  else return false;
  end if;
  if pr.track_inventory then
    select * into inv from product_inventory where product_id = pr.id;
    if not found or inv.quantity <= 0 then return false; end if;
  end if;
  return true;
end $$;

-- ---------- rate limiting (used by the place-order Edge Function) ----------
create or replace function hit_rate_limit(p_key text, p_max int, p_window_seconds int) returns boolean
language plpgsql security definer set search_path = public as $$
declare r rate_limits;
begin
  insert into rate_limits(key, window_start, hits) values (p_key, now(), 0) on conflict (key) do nothing;
  select * into r from rate_limits where key = p_key for update;
  if r.window_start < now() - make_interval(secs => p_window_seconds) then
    update rate_limits set window_start = now(), hits = 1 where key = p_key; return true;
  end if;
  if r.hits >= p_max then return false; end if;
  update rate_limits set hits = hits + 1 where key = p_key; return true;
end $$;

-- ---------- public menu + settings (website) ----------
create or replace function get_public_settings() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'business_name', business_name, 'tagline', tagline, 'phone', phone, 'whatsapp', whatsapp, 'email', email,
    'address_line', address_line, 'city', city, 'state', state, 'pincode', pincode, 'timezone', timezone,
    'open_time', to_char(open_time,'HH24:MI'), 'close_time', to_char(close_time,'HH24:MI'),
    'pickup_enabled', pickup_enabled, 'delivery_enabled', delivery_enabled,
    'delivery_fee', delivery_fee, 'free_delivery_above', free_delivery_above, 'min_order_amount', min_order_amount,
    'delivery_pincodes', to_jsonb(delivery_pincodes), 'delivery_note', delivery_note,
    'upi_enabled', upi_enabled, 'cod_enabled', cod_enabled, 'upi_id', upi_id, 'upi_payee_name', upi_payee_name,
    'upi_qr_url', upi_qr_url, 'payment_instructions', payment_instructions,
    'tax_enabled', tax_enabled, 'tax_label', tax_label, 'tax_rate', tax_rate, 'prices_include_tax', prices_include_tax,
    'welcome_stamps', welcome_stamps, 'stamps_per_order', stamps_per_order, 'reward_threshold', reward_threshold,
    'reward_description', reward_description)
  from settings where id = 1;
$$;

create or replace function get_menu() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s settings; result jsonb;
begin
  select * into s from settings where id = 1;
  select jsonb_build_object(
    'settings', get_public_settings(),
    'addons', coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'price',a.price) order by a.sort_order, a.name)
                        from addons a where a.is_active), '[]'::jsonb),
    'categories', coalesce((
      select jsonb_agg(cat order by (cat->>'sort_order')::int, cat->>'name') from (
        select jsonb_build_object(
          'id', c.id, 'name', c.name, 'slug', c.slug, 'description', c.description, 'image_url', c.image_url,
          'is_drink', c.is_drink, 'sort_order', c.sort_order,
          'products', coalesce((
            select jsonb_agg(jsonb_build_object(
              'id', p.id, 'name', p.name, 'slug', p.slug, 'description', p.description, 'image_url', p.image_url,
              'price', p.price, 'original_price', p.original_price, 'size_label', p.size_label, 'diet', p.diet,
              'is_featured', p.is_featured,
              'availability', case when p.availability = 'AVAILABLE' and not product_orderable(p.id) then 'OUT_OF_STOCK' else p.availability::text end,
              'orderable', product_orderable(p.id)) order by p.sort_order, p.name)
            from products p
            where p.category_id = c.id and p.is_active and (s.show_unavailable_products or product_orderable(p.id))
          ), '[]'::jsonb)) as cat
        from product_categories c where c.is_active
      ) x where jsonb_array_length(cat->'products') > 0
    ), '[]'::jsonb)
  ) into result;
  return result;
end $$;

-- ---------- notifications ----------
create or replace function enqueue_order_notification(p_order uuid, p_type text) returns void
language plpgsql security definer set search_path = public as $$
declare o orders; s settings; la loyalty_accounts; first text; link text; msg text; place text;
begin
  select * into o from orders where id = p_order;
  if not found then return; end if;
  select * into s from settings where id = 1;
  select * into la from loyalty_accounts where customer_id = o.customer_id;
  first := split_part(o.customer_name, ' ', 1);
  link := rtrim(coalesce(s.website_url, ''), '/') || '/track.html?t=' || o.tracking_token;
  place := case when o.fulfilment = 'PICKUP' then 'Pickup from our ' || coalesce(s.address_line, 'kitchen')
                else 'Delivery to ' || coalesce(o.delivery_address->>'area', o.delivery_address->>'line1', 'your address') end;
  msg := case p_type
    when 'ORDER_PLACED' then
      'Hi ' || first || ', thank you for ordering from ' || s.business_name || '. Your order ' || o.order_number ||
      ' for ' || money_fmt(o.total) || ' has been received. ' || place ||
      case when o.scheduled_for is not null then ' at ' || to_char(o.scheduled_for at time zone s.timezone, 'DD Mon, HH12:MI AM') else ', as soon as possible' end ||
      '. Track your order and download your invoice here: ' || link
    when 'CONFIRMED' then 'Hi ' || first || ', your order ' || o.order_number || ' is confirmed. We will start preparing it shortly. Track: ' || link
    when 'PREPARING' then 'Hi ' || first || ', we are preparing your order ' || o.order_number || ' right now. Track: ' || link
    when 'PACKED' then case when o.fulfilment = 'PICKUP'
      then 'Hi ' || first || ', your order ' || o.order_number || ' is packed and ready for pickup at ' || coalesce(s.address_line, 'our kitchen') || '.'
      else 'Hi ' || first || ', your order ' || o.order_number || ' is packed and will be out for delivery soon. Track: ' || link end
    when 'OUT_FOR_DELIVERY' then 'Hi ' || first || ', your order ' || o.order_number || ' is out for delivery and will reach you shortly. Track: ' || link
    when 'ON_HOLD' then 'Hi ' || first || ', your order ' || o.order_number || ' is on hold for a moment. We will update you shortly or call you if we need anything.'
    when 'DELIVERED' then
      'Thank you for choosing Sip & Soul! We hope you enjoyed your experience with us. It was our pleasure serving you. We look forward to welcoming you again. Sip & Soul, Nourish What Matters.' ||
      case when la.customer_id is not null then ' Loyalty card: ' || la.cycle_stamps || ' of ' || s.reward_threshold || ' stamps.' else '' end
    when 'CANCELLED' then 'Hi ' || first || ', your order ' || o.order_number || ' has been cancelled. If you already paid, we will contact you about the refund. Questions? Call ' || coalesce(s.phone, 'us') || '.'
    else null end;
  if msg is null then return; end if;
  insert into notification_queue(order_id, customer_id, type, recipient, message, payload, dedupe_key)
  values (o.id, o.customer_id, p_type, o.customer_phone, msg,
          jsonb_build_object('first_name', first, 'order_number', o.order_number, 'total', money_fmt(o.total), 'link', link, 'email', o.customer_email),
          case when p_type = 'ON_HOLD' then null else o.id::text || ':' || p_type end)
  on conflict (dedupe_key) do nothing;
end $$;

-- ---------- loyalty ----------
create or replace function apply_stamps(p_customer uuid, p_stamps int, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
declare s settings; la loyalty_accounts; c customers; rid uuid;
begin
  select * into s from settings where id = 1;
  insert into loyalty_accounts(customer_id) values (p_customer) on conflict do nothing;
  update loyalty_accounts set
    total_stamps = greatest(total_stamps + p_stamps, 0),
    cycle_stamps = greatest(cycle_stamps + p_stamps, 0),
    welcome_stamps = welcome_stamps + case when p_kind = 'WELCOME' then p_stamps else 0 end,
    earned_stamps = greatest(earned_stamps + case when p_kind <> 'WELCOME' then p_stamps else 0 end, 0),
    updated_at = now()
  where customer_id = p_customer returning * into la;
  while la.cycle_stamps >= s.reward_threshold loop
    insert into rewards(customer_id, description) values (p_customer, s.reward_description) returning id into rid;
    update loyalty_accounts set cycle_stamps = cycle_stamps - s.reward_threshold, rewards_generated = rewards_generated + 1
      where customer_id = p_customer returning * into la;
    select * into c from customers where id = p_customer;
    insert into notification_queue(customer_id, type, recipient, message, dedupe_key)
    values (p_customer, 'REWARD_AVAILABLE', c.phone,
      'Hi ' || split_part(c.name,' ',1) || ', you have collected ' || s.reward_threshold || ' stamps. Your reward is ready: ' || s.reward_description || '. Mention it on your next order.',
      'reward:' || rid)
    on conflict (dedupe_key) do nothing;
  end loop;
end $$;

create or replace function award_order_stamp(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o orders; s settings; tid uuid;
begin
  select * into o from orders where id = p_order;
  select * into s from settings where id = 1;
  if s.stamps_per_order <= 0 then return; end if;
  insert into loyalty_transactions(customer_id, order_id, type, stamps, note, created_by)
  values (o.customer_id, o.id, 'ORDER', s.stamps_per_order, 'Delivered order ' || o.order_number, auth.uid())
  on conflict (order_id, type) where order_id is not null do nothing
  returning id into tid;
  if tid is null then return; end if;           -- already stamped: idempotent
  perform apply_stamps(o.customer_id, s.stamps_per_order, 'ORDER');
end $$;

-- ---------- order creation (called only by the place-order Edge Function) ----------
create or replace function create_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s settings; o orders; ex orders; c customers; la loyalty_accounts;
  v_name text; v_phone text; v_email text; v_type fulfilment_type; v_pay payment_method;
  v_addr jsonb; v_sched timestamptz; v_local timestamp; v_new boolean := false;
  it jsonb; pr record; v_qty int; v_ids jsonb; v_addons jsonb; v_addon_total numeric; v_count int;
  v_unit numeric; v_sub numeric := 0; v_fee numeric := 0; v_tax numeric := 0; v_total numeric; v_base numeric;
begin
  if coalesce(p->>'idempotency_key','') <> '' then
    select * into ex from orders where idempotency_key = p->>'idempotency_key';
    if found then
      return jsonb_build_object('order_id', ex.id, 'order_number', ex.order_number, 'tracking_token', ex.tracking_token, 'total', ex.total, 'duplicate', true);
    end if;
  end if;

  select * into s from settings where id = 1;

  v_name := btrim(coalesce(p->>'name',''));
  if length(v_name) < 2 or length(v_name) > 80 then raise exception 'INVALID_NAME'; end if;
  v_phone := normalize_phone(p->>'phone');
  if v_phone is null then raise exception 'INVALID_PHONE'; end if;
  v_email := nullif(lower(btrim(coalesce(p->>'email',''))), '');
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'INVALID_EMAIL'; end if;

  begin v_type := (p->>'fulfilment')::fulfilment_type; exception when others then raise exception 'INVALID_FULFILMENT'; end;
  if v_type is null then raise exception 'INVALID_FULFILMENT'; end if;
  if v_type = 'PICKUP' and not s.pickup_enabled then raise exception 'PICKUP_DISABLED'; end if;
  if v_type = 'DELIVERY' and not s.delivery_enabled then raise exception 'DELIVERY_DISABLED'; end if;

  begin v_pay := (p->>'payment_method')::payment_method; exception when others then raise exception 'INVALID_PAYMENT_METHOD'; end;
  if v_pay is null then raise exception 'INVALID_PAYMENT_METHOD'; end if;
  if v_pay = 'UPI' and not s.upi_enabled then raise exception 'UPI_DISABLED'; end if;
  if v_pay = 'COD' and not s.cod_enabled then raise exception 'COD_DISABLED'; end if;

  if v_type = 'DELIVERY' then
    v_addr := jsonb_build_object(
      'line1', btrim(coalesce(p#>>'{address,line1}','')),
      'area', nullif(btrim(coalesce(p#>>'{address,area}','')), ''),
      'landmark', nullif(btrim(coalesce(p#>>'{address,landmark}','')), ''),
      'city', coalesce(nullif(btrim(coalesce(p#>>'{address,city}','')), ''), s.city),
      'pincode', btrim(coalesce(p#>>'{address,pincode}','')));
    if length(v_addr->>'line1') < 5 or length(v_addr->>'line1') > 200 then raise exception 'INVALID_ADDRESS'; end if;
    if (v_addr->>'pincode') !~ '^[1-9][0-9]{5}$' then raise exception 'INVALID_PINCODE'; end if;
    if coalesce(array_length(s.delivery_pincodes, 1), 0) > 0 and not ((v_addr->>'pincode') = any(s.delivery_pincodes)) then
      raise exception 'OUTSIDE_DELIVERY_AREA';
    end if;
  end if;

  if coalesce(p->>'scheduled_for','') <> '' then
    begin v_sched := (p->>'scheduled_for')::timestamptz; exception when others then raise exception 'INVALID_TIME'; end;
    if v_sched < now() - interval '5 minutes' or v_sched > now() + interval '7 days' then raise exception 'INVALID_TIME'; end if;
    v_local := v_sched at time zone s.timezone;
    if v_local::time < s.open_time or v_local::time > s.close_time then raise exception 'OUTSIDE_HOURS'; end if;
  end if;

  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 then raise exception 'EMPTY_CART'; end if;
  if jsonb_array_length(p->'items') > 40 then raise exception 'TOO_MANY_ITEMS'; end if;

  -- customer (matched internally by phone; never exposed back)
  select * into c from customers where phone = v_phone for update;
  if not found then
    insert into customers(name, phone, email) values (v_name, v_phone, v_email) returning * into c;
    v_new := true;
    insert into loyalty_accounts(customer_id) values (c.id) on conflict do nothing;
    if s.welcome_stamps > 0 then
      insert into loyalty_transactions(customer_id, type, stamps, note) values (c.id, 'WELCOME', s.welcome_stamps, 'Welcome stamps for first order');
      perform apply_stamps(c.id, s.welcome_stamps, 'WELCOME');
    end if;
  else
    update customers set name = v_name, email = coalesce(v_email, email) where id = c.id returning * into c;
  end if;

  insert into orders(order_number, customer_id, fulfilment, payment_method, scheduled_for, customer_name, customer_phone, customer_email,
                     delivery_address, instructions, subtotal, total, tracking_token, idempotency_key, tax_inclusive)
  values (
    s.order_prefix || '-' || to_char(now() at time zone s.timezone, 'YYMMDD') || '-' || lpad(nextval('order_seq')::text, 4, '0'),
    c.id, v_type, v_pay, v_sched, v_name, v_phone, v_email, v_addr,
    nullif(left(btrim(coalesce(p->>'instructions','')), 300), ''),
    0, 0,
    replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
    nullif(p->>'idempotency_key', ''), s.prices_include_tax)
  returning * into o;

  for it in select * from jsonb_array_elements(p->'items') loop
    begin v_qty := (it->>'quantity')::int; exception when others then raise exception 'INVALID_QUANTITY'; end;
    if v_qty is null or v_qty < 1 or v_qty > 50 then raise exception 'INVALID_QUANTITY'; end if;

    select p2.id, p2.name, p2.price, p2.track_inventory, cat.name as cat_name, cat.is_drink
      into pr
      from products p2 join product_categories cat on cat.id = p2.category_id
     where p2.id = (it->>'product_id')::uuid
     for update of p2;
    if not found then raise exception 'PRODUCT_UNAVAILABLE:unknown item'; end if;
    if not product_orderable(pr.id) then raise exception 'PRODUCT_UNAVAILABLE:%', pr.name; end if;

    if pr.track_inventory then
      update product_inventory set quantity = quantity - v_qty, updated_at = now()
       where product_id = pr.id and quantity >= v_qty;
      if not found then raise exception 'INSUFFICIENT_STOCK:%', pr.name; end if;
    end if;

    v_ids := coalesce(it->'addon_ids', '[]'::jsonb);
    v_addons := '[]'::jsonb; v_addon_total := 0;
    if jsonb_typeof(v_ids) = 'array' and jsonb_array_length(v_ids) > 0 then
      if not pr.is_drink then raise exception 'ADDONS_NOT_ALLOWED:%', pr.name; end if;
      select coalesce(jsonb_agg(jsonb_build_object('name', a.name, 'price', a.price) order by a.sort_order), '[]'::jsonb),
             coalesce(sum(a.price), 0), count(*)
        into v_addons, v_addon_total, v_count
        from addons a
       where a.is_active and a.id in (select x::uuid from jsonb_array_elements_text(v_ids) x);
      if v_count <> (select count(distinct x) from jsonb_array_elements_text(v_ids) x) then raise exception 'ADDON_UNAVAILABLE'; end if;
    end if;

    v_base := pr.price;
    v_unit := pr.price + v_addon_total;
    insert into order_items(order_id, product_id, product_name, category_name, is_drink, base_price, addons, sweetness, unit_price, quantity, line_total)
    values (o.id, pr.id, pr.name, pr.cat_name, pr.is_drink, v_base, v_addons,
            nullif(left(btrim(coalesce(it->>'sweetness','')), 40), ''), v_unit, v_qty, v_unit * v_qty);
    v_sub := v_sub + v_unit * v_qty;
  end loop;

  if v_sub < s.min_order_amount then raise exception 'BELOW_MINIMUM:%', s.min_order_amount; end if;

  if v_type = 'DELIVERY' then
    v_fee := case when s.free_delivery_above is not null and v_sub >= s.free_delivery_above then 0 else s.delivery_fee end;
  end if;
  if s.tax_enabled and s.tax_rate > 0 then
    if s.prices_include_tax then
      v_tax := round((v_sub + v_fee) - (v_sub + v_fee) / (1 + s.tax_rate / 100), 2);
      v_total := v_sub + v_fee;
    else
      v_tax := round((v_sub + v_fee) * s.tax_rate / 100, 2);
      v_total := v_sub + v_fee + v_tax;
    end if;
  else
    v_total := v_sub + v_fee;
  end if;

  update orders set subtotal = v_sub, delivery_fee = v_fee, tax_amount = v_tax, total = v_total where id = o.id returning * into o;
  insert into payments(order_id, method, amount) values (o.id, v_pay, v_total);
  insert into order_status_history(order_id, from_status, to_status, note) values (o.id, null, 'NEW', 'Order placed on website');

  if v_type = 'DELIVERY' then
    insert into customer_addresses(customer_id, line1, area, landmark, city, pincode)
    values (c.id, v_addr->>'line1', v_addr->>'area', v_addr->>'landmark', v_addr->>'city', v_addr->>'pincode')
    on conflict (customer_id, line1, pincode) do update set last_used_at = now(), area = excluded.area, landmark = excluded.landmark;
  end if;
  if (p->>'marketing_consent') = 'true' then
    insert into customer_consents(customer_id, granted) values (c.id, true);
  end if;

  perform enqueue_order_notification(o.id, 'ORDER_PLACED');
  select * into la from loyalty_accounts where customer_id = c.id;

  return jsonb_build_object(
    'order_id', o.id, 'order_number', o.order_number, 'tracking_token', o.tracking_token,
    'subtotal', o.subtotal, 'delivery_fee', o.delivery_fee, 'tax_amount', o.tax_amount, 'total', o.total,
    'fulfilment', o.fulfilment, 'payment_method', o.payment_method,
    'is_new_customer', v_new, 'welcome_stamps', case when v_new then s.welcome_stamps else 0 end,
    'cycle_stamps', coalesce(la.cycle_stamps, 0), 'reward_threshold', s.reward_threshold,
    'rewards_available', (select count(*) from rewards r where r.customer_id = c.id and r.status = 'AVAILABLE'),
    'duplicate', false);
end $$;

-- ---------- status flow (CRM) ----------
create or replace function guard_order_status() returns trigger language plpgsql as $$
begin
  if new.status is distinct from old.status and coalesce(current_setting('app.status_rpc', true), '') <> 'on' then
    raise exception 'Use set_order_status() to change order status';
  end if;
  if new.payment_status is distinct from old.payment_status and coalesce(current_setting('app.payment_rpc', true), '') <> 'on' then
    raise exception 'Use set_payment_status() to change payment status';
  end if;
  return new;
end $$;
drop trigger if exists trg_orders_guard on orders;
create trigger trg_orders_guard before update on orders for each row execute function guard_order_status();

create or replace function set_order_status(p_order uuid, p_to order_status, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o orders; allowed text[]; who text;
begin
  if not is_staff() then raise exception 'NOT_AUTHORISED'; end if;
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.status = p_to then raise exception 'ALREADY_IN_STATUS'; end if;

  allowed := case o.status
    when 'NEW' then array['CONFIRMED','ON_HOLD','CANCELLED']
    when 'CONFIRMED' then array['PREPARING','ON_HOLD','CANCELLED']
    when 'PREPARING' then array['PACKED','ON_HOLD','CANCELLED']
    when 'PACKED' then case when o.fulfilment = 'DELIVERY' then array['OUT_FOR_DELIVERY','ON_HOLD','CANCELLED'] else array['DELIVERED','ON_HOLD','CANCELLED'] end
    when 'OUT_FOR_DELIVERY' then array['DELIVERED','ON_HOLD','CANCELLED']
    when 'ON_HOLD' then array[coalesce(o.hold_from, 'NEW')::text, 'CANCELLED']
    else array[]::text[] end;
  if not (p_to::text = any(allowed)) then
    raise exception 'INVALID_TRANSITION:% to %', o.status, p_to;
  end if;

  perform set_config('app.status_rpc', 'on', true);
  update orders set
    status = p_to,
    hold_from = case when p_to = 'ON_HOLD' then o.status else null end,
    tracking_revoked_at = case when p_to in ('DELIVERED','CANCELLED') then now() else tracking_revoked_at end
  where id = o.id;
  perform set_config('app.status_rpc', 'off', true);

  select email into who from staff_profiles where user_id = auth.uid();
  insert into order_status_history(order_id, from_status, to_status, changed_by, changed_by_email, note)
  values (o.id, o.status, p_to, auth.uid(), who, nullif(btrim(coalesce(p_note,'')), ''));

  if p_to = 'DELIVERED' then
    perform award_order_stamp(o.id);
  elsif p_to = 'CANCELLED' then
    update product_inventory pi set quantity = pi.quantity + x.q, updated_at = now()
      from (select oi.product_id, sum(oi.quantity) q from order_items oi join products pr on pr.id = oi.product_id
             where oi.order_id = o.id and pr.track_inventory group by oi.product_id) x
     where pi.product_id = x.product_id;
    if o.reward_id is not null then
      update rewards set status = 'AVAILABLE', redeemed_at = null, redeemed_order_id = null, redeemed_by = null, discount_amount = null where id = o.reward_id;
      update loyalty_accounts set rewards_redeemed = greatest(rewards_redeemed - 1, 0) where customer_id = o.customer_id;
    end if;
  end if;

  perform enqueue_order_notification(o.id, p_to::text);
  return jsonb_build_object('order_id', o.id, 'from', o.status, 'to', p_to);
end $$;

create or replace function set_payment_status(p_order uuid, p_status payment_status, p_reference text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o orders; s settings; tid uuid;
begin
  if not is_staff() then raise exception 'NOT_AUTHORISED'; end if;
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.payment_status = p_status and p_reference is null then raise exception 'ALREADY_IN_STATUS'; end if;
  perform set_config('app.payment_rpc', 'on', true);
  update orders set payment_status = p_status where id = o.id;
  perform set_config('app.payment_rpc', 'off', true);
  update payments set status = p_status, reference = coalesce(nullif(btrim(coalesce(p_reference,'')),''), reference),
         verified_by = case when p_status = 'PAID' then auth.uid() else verified_by end,
         verified_at = case when p_status = 'PAID' then now() else verified_at end, updated_at = now()
   where order_id = o.id;
  if p_status = 'REFUNDED' and exists (select 1 from loyalty_transactions where order_id = o.id and type = 'ORDER') then
    select * into s from settings where id = 1;
    insert into loyalty_transactions(customer_id, order_id, type, stamps, note, created_by)
    values (o.customer_id, o.id, 'REFUND_REVERSAL', -s.stamps_per_order, 'Refund on ' || o.order_number, auth.uid())
    on conflict (order_id, type) where order_id is not null do nothing returning id into tid;
    if tid is not null then perform apply_stamps(o.customer_id, -s.stamps_per_order, 'REFUND_REVERSAL'); end if;
  end if;
  return jsonb_build_object('order_id', o.id, 'payment_status', p_status);
end $$;

create or replace function redeem_reward(p_reward uuid, p_order uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r rewards; o orders; s settings; v_disc numeric; v_base numeric; v_tax numeric := 0; v_total numeric;
begin
  if not is_staff() then raise exception 'NOT_AUTHORISED'; end if;
  select * into r from rewards where id = p_reward for update;
  if not found or r.status <> 'AVAILABLE' then raise exception 'REWARD_NOT_AVAILABLE'; end if;
  if p_order is not null then
    select * into o from orders where id = p_order for update;
    if not found then raise exception 'ORDER_NOT_FOUND'; end if;
    if o.customer_id <> r.customer_id then raise exception 'REWARD_CUSTOMER_MISMATCH'; end if;
    if o.status in ('DELIVERED','CANCELLED') then raise exception 'ORDER_CLOSED'; end if;
    if o.reward_id is not null then raise exception 'ORDER_HAS_REWARD'; end if;
    select max(base_price) into v_disc from order_items where order_id = o.id and is_drink;
    if v_disc is null then raise exception 'NO_BEVERAGE_IN_ORDER'; end if;
    select * into s from settings where id = 1;
    v_base := o.subtotal - v_disc + o.delivery_fee;
    if o.tax_amount > 0 and s.tax_rate > 0 then
      if o.tax_inclusive then v_tax := round(v_base - v_base / (1 + s.tax_rate / 100), 2); v_total := v_base;
      else v_tax := round(v_base * s.tax_rate / 100, 2); v_total := v_base + v_tax; end if;
    else v_total := v_base; end if;
    update orders set reward_id = r.id, discount = v_disc, tax_amount = v_tax, total = v_total where id = o.id;
    update payments set amount = v_total, updated_at = now() where order_id = o.id;
  end if;
  update rewards set status = 'REDEEMED', redeemed_at = now(), redeemed_order_id = p_order, redeemed_by = auth.uid(), discount_amount = v_disc where id = r.id;
  update loyalty_accounts set rewards_redeemed = rewards_redeemed + 1, updated_at = now() where customer_id = r.customer_id;
  return jsonb_build_object('reward_id', r.id, 'order_id', p_order, 'discount', v_disc);
end $$;

create or replace function adjust_stamps(p_customer uuid, p_stamps int, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'NOT_AUTHORISED'; end if;
  if p_stamps = 0 or abs(p_stamps) > 20 then raise exception 'INVALID_STAMPS'; end if;
  insert into loyalty_transactions(customer_id, type, stamps, note, created_by) values (p_customer, 'MANUAL', p_stamps, coalesce(p_note,'Manual adjustment'), auth.uid());
  perform apply_stamps(p_customer, p_stamps, 'MANUAL');
end $$;

-- ---------- invoices ----------
create or replace function reserve_invoice(p_order uuid, p_reissue boolean default false, p_reason text default null, p_by uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cur invoices; o orders; s settings; v_num text; v_base text; v_ver int; inv invoices;
begin
  select * into o from orders where id = p_order;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  select * into cur from invoices where order_id = p_order and is_current for update;
  if found and not p_reissue then
    return jsonb_build_object('invoice_id', cur.id, 'invoice_number', cur.invoice_number, 'version', cur.version, 'storage_path', cur.storage_path, 'issued_at', cur.issued_at, 'existing', true);
  end if;
  if found then
    v_base := split_part(cur.invoice_number, '-R', 1);
    v_ver := cur.version + 1;
    v_num := v_base || '-R' || (v_ver - 1);
    update invoices set is_current = false where id = cur.id;
  else
    update settings set invoice_next = invoice_next + 1 where id = 1 returning * into s;
    v_num := s.invoice_prefix || '-' || to_char(now() at time zone s.timezone, 'YYYY') || '-' || lpad((s.invoice_next - 1)::text, 5, '0');
    v_ver := 1;
  end if;
  insert into invoices(order_id, invoice_number, version, total, reason, issued_by)
  values (p_order, v_num, v_ver, o.total, p_reason, p_by) returning * into inv;
  return jsonb_build_object('invoice_id', inv.id, 'invoice_number', inv.invoice_number, 'version', inv.version, 'storage_path', null, 'issued_at', inv.issued_at, 'existing', false);
end $$;

create or replace function attach_invoice_file(p_invoice uuid, p_path text) returns void
language sql security definer set search_path = public as $$
  update invoices set storage_path = p_path where id = p_invoice;
$$;

create or replace function invoice_payload(p_order uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'order', to_jsonb(o) - 'tracking_token' - 'idempotency_key',
    'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.product_name) from order_items i where i.order_id = o.id), '[]'::jsonb),
    'settings', to_jsonb(s),
    'payment', (select to_jsonb(p) from payments p where p.order_id = o.id),
    'loyalty', (select to_jsonb(l) from loyalty_accounts l where l.customer_id = o.customer_id),
    'reward', (select to_jsonb(r) from rewards r where r.id = o.reward_id))
  from orders o cross join settings s where o.id = p_order and s.id = 1;
$$;

-- returns the invoice path for a valid, unrevoked tracking token
create or replace function invoice_path_for_token(p_token text) returns text
language sql stable security definer set search_path = public as $$
  select i.storage_path from orders o join invoices i on i.order_id = o.id and i.is_current
   where o.tracking_token = p_token and o.tracking_revoked_at is null and length(p_token) >= 32;
$$;

create or replace function order_id_for_token(p_token text) returns uuid
language sql stable security definer set search_path = public as $$
  select id from orders where tracking_token = p_token and tracking_revoked_at is null and length(p_token) >= 32;
$$;

-- ---------- public tracking ----------
create or replace function get_tracking(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o orders; s settings; la loyalty_accounts;
begin
  if p_token is null or length(p_token) < 32 then return jsonb_build_object('state','NOT_FOUND'); end if;
  select * into o from orders where tracking_token = p_token;
  if not found then return jsonb_build_object('state','NOT_FOUND'); end if;
  select * into s from settings where id = 1;
  if o.status = 'DELIVERED' then
    return jsonb_build_object('state','DELIVERED', 'order_number', o.order_number, 'fulfilment', o.fulfilment, 'business_name', s.business_name);
  elsif o.status = 'CANCELLED' then
    return jsonb_build_object('state','CANCELLED', 'order_number', o.order_number, 'business_name', s.business_name, 'phone', s.phone);
  end if;
  select * into la from loyalty_accounts where customer_id = o.customer_id;
  return jsonb_build_object(
    'state', 'ACTIVE', 'order_number', o.order_number, 'status', o.status, 'hold_from', o.hold_from,
    'fulfilment', o.fulfilment, 'payment_method', o.payment_method, 'payment_status', o.payment_status,
    'scheduled_for', o.scheduled_for, 'created_at', o.created_at,
    'first_name', split_part(o.customer_name, ' ', 1),
    'phone_masked', '+91 ••••••' || right(o.customer_phone, 4),
    'area', coalesce(o.delivery_address->>'area', null),
    'subtotal', o.subtotal, 'discount', o.discount, 'delivery_fee', o.delivery_fee, 'tax_amount', o.tax_amount, 'total', o.total,
    'items', coalesce((select jsonb_agg(jsonb_build_object('name', i.product_name, 'quantity', i.quantity, 'addons', i.addons, 'sweetness', i.sweetness, 'line_total', i.line_total) order by i.product_name) from order_items i where i.order_id = o.id), '[]'::jsonb),
    'timeline', coalesce((select jsonb_agg(jsonb_build_object('status', h.to_status, 'at', h.created_at) order by h.created_at) from order_status_history h where h.order_id = o.id), '[]'::jsonb),
    'has_invoice', exists(select 1 from invoices i where i.order_id = o.id and i.is_current and i.storage_path is not null),
    'loyalty', jsonb_build_object('cycle_stamps', coalesce(la.cycle_stamps,0), 'threshold', s.reward_threshold),
    'upi_id', case when o.payment_method = 'UPI' and o.payment_status = 'PENDING' then s.upi_id end,
    'business_name', s.business_name, 'phone', s.phone, 'pickup_address', case when o.fulfilment = 'PICKUP' then s.address_line end);
end $$;

-- ---------- notification worker helpers ----------
create or replace function claim_notifications(p_limit int default 20) returns setof notification_queue
language plpgsql security definer set search_path = public as $$
begin
  return query
  update notification_queue n set retry_count = n.retry_count + 1
   where n.id in (select id from notification_queue where status in ('PENDING','FAILED') and retry_count < 5
                  order by created_at limit p_limit for update skip locked)
  returning n.*;
end $$;

create or replace function mark_notification(p_id uuid, p_status notification_status, p_error text default null) returns void
language sql security definer set search_path = public as $$
  update notification_queue set status = p_status, error = p_error, sent_at = case when p_status = 'SENT' then now() else sent_at end where id = p_id;
$$;

create or replace function mark_notification_manual(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'NOT_AUTHORISED'; end if;
  update notification_queue set status = 'SENT', sent_at = now(), error = 'Sent manually from CRM' where id = p_id;
end $$;

-- ---------- dashboard & reports (CRM) ----------
create or replace function crm_dashboard(p_from timestamptz, p_to timestamptz) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s settings; tz text; res jsonb;
begin
  if not is_staff() then raise exception 'NOT_AUTHORISED'; end if;
  select * into s from settings where id = 1; tz := s.timezone;
  with o as (select * from orders where created_at >= p_from and created_at < p_to),
       ok as (select * from o where status <> 'CANCELLED')
  select jsonb_build_object(
    'orders', (select count(*) from o),
    'revenue', (select coalesce(sum(total),0) from ok),
    'collected', (select coalesce(sum(total),0) from ok where payment_status = 'PAID'),
    'avg_order', (select coalesce(round(avg(total),2),0) from ok),
    'cancelled', (select count(*) from o where status = 'CANCELLED'),
    'by_status', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select status, count(*) n from o group by status) x),
    'pipeline', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select status, count(*) n from orders where status not in ('DELIVERED','CANCELLED') group by status) x),
    'fulfilment', (select coalesce(jsonb_object_agg(fulfilment, n), '{}'::jsonb) from (select fulfilment, count(*) n from ok group by fulfilment) x),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('method', payment_method, 'orders', n, 'amount', amt, 'paid', paid)), '[]'::jsonb)
                 from (select payment_method, count(*) n, sum(total) amt, sum(total) filter (where payment_status='PAID') paid from ok group by payment_method) x),
    'pending_payments', (select jsonb_build_object('count', count(*), 'amount', coalesce(sum(total),0)) from orders where payment_status = 'PENDING' and status <> 'CANCELLED'),
    'series', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'orders', coalesce(n,0), 'revenue', coalesce(r,0)) order by d), '[]'::jsonb)
               from (select gs::date d from generate_series((p_from at time zone tz)::date::timestamp, ((p_to - interval '1 second') at time zone tz)::date::timestamp, interval '1 day') gs) days
               left join (select (created_at at time zone tz)::date dd, count(*) n, sum(total) r from ok group by 1) t on t.dd = days.d),
    'hours', (select coalesce(jsonb_agg(jsonb_build_object('hour', h, 'orders', n) order by h), '[]'::jsonb)
              from (select extract(hour from created_at at time zone tz)::int h, count(*) n from ok group by 1) x),
    'top_products', (select coalesce(jsonb_agg(jsonb_build_object('name', product_name, 'qty', q, 'revenue', r) order by q desc), '[]'::jsonb)
                     from (select i.product_name, sum(i.quantity) q, sum(i.line_total) r from order_items i join ok on ok.id = i.order_id group by 1 order by 2 desc limit 8) x),
    'least_products', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'qty', q) order by q), '[]'::jsonb)
                     from (select p.name, coalesce(sum(i.quantity),0) q from products p left join order_items i on i.product_id = p.id and i.order_id in (select id from ok)
                            where p.is_active group by p.name order by 2 asc, 1 limit 8) x),
    'customers_total', (select count(*) from customers),
    'new_customers', (select count(*) from customers where created_at >= p_from and created_at < p_to),
    'repeat_customers', (select count(*) from (select customer_id from orders where status <> 'CANCELLED' group by customer_id having count(*) >= 2) x),
    'completed_orders', (select count(*) from orders where status = 'DELIVERED'),
    'rewards_available', (select count(*) from rewards where status = 'AVAILABLE'),
    'rewards_generated', (select count(*) from rewards where generated_at >= p_from and generated_at < p_to),
    'rewards_redeemed', (select count(*) from rewards where redeemed_at >= p_from and redeemed_at < p_to),
    'out_of_stock', (select count(*) from products p where p.is_active and (p.availability = 'OUT_OF_STOCK' or (p.track_inventory and coalesce((select quantity from product_inventory where product_id = p.id),0) <= 0))),
    'temp_unavailable', (select count(*) from products where is_active and availability = 'TEMP_UNAVAILABLE'),
    'low_stock', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'quantity', i.quantity, 'threshold', i.low_stock_threshold)), '[]'::jsonb)
                  from products p join product_inventory i on i.product_id = p.id where p.track_inventory and p.is_active and i.quantity <= i.low_stock_threshold),
    'stockouts', (select coalesce(jsonb_agg(jsonb_build_object('name', p.name, 'times', n) order by n desc), '[]'::jsonb)
                  from (select product_id, count(*) n from availability_log where to_status = 'OUT_OF_STOCK' and created_at >= p_from and created_at < p_to group by 1) x join products p on p.id = x.product_id),
    'recent', (select coalesce(jsonb_agg(r order by (r->>'created_at') desc), '[]'::jsonb) from (
                 select jsonb_build_object('id', id, 'order_number', order_number, 'customer_name', customer_name, 'created_at', created_at, 'total', total,
                   'payment_method', payment_method, 'payment_status', payment_status, 'status', status, 'fulfilment', fulfilment) r
                 from orders order by created_at desc limit 8) y)
  ) into res;
  return res;
end $$;

-- ---------- security: RLS ----------
do $$ declare t text; begin
  foreach t in array array['staff_profiles','settings','product_categories','products','product_inventory','addons','availability_log',
    'customers','customer_addresses','customer_consents','orders','order_items','payments','order_status_history',
    'loyalty_accounts','loyalty_transactions','rewards','invoices','notification_queue','rate_limits'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists staff_all on %I', t);
    if t not in ('staff_profiles','rate_limits') then
      execute format('create policy staff_all on %I for all to authenticated using (is_staff()) with check (is_staff())', t);
    end if;
  end loop;
end $$;

drop policy if exists staff_self on staff_profiles;
create policy staff_self on staff_profiles for select to authenticated using (user_id = auth.uid() or is_staff());

drop policy if exists public_read on product_categories;
create policy public_read on product_categories for select to anon, authenticated using (is_active);
drop policy if exists public_read on products;
create policy public_read on products for select to anon, authenticated
  using (is_active and exists (select 1 from product_categories c where c.id = category_id and c.is_active));
drop policy if exists public_read on addons;
create policy public_read on addons for select to anon, authenticated using (is_active);

-- ---------- function privileges ----------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function is_staff() to anon, authenticated;
grant execute on function get_menu(), get_public_settings(), get_tracking(text) to anon, authenticated;
grant execute on function product_orderable(uuid) to anon, authenticated;
grant execute on function set_order_status(uuid, order_status, text), set_payment_status(uuid, payment_status, text),
  redeem_reward(uuid, uuid), adjust_stamps(uuid, int, text), crm_dashboard(timestamptz, timestamptz),
  mark_notification_manual(uuid) to authenticated;
grant execute on function create_order(jsonb), hit_rate_limit(text, int, int), reserve_invoice(uuid, boolean, text, uuid),
  attach_invoice_file(uuid, text), invoice_payload(uuid), invoice_path_for_token(text), order_id_for_token(text),
  claim_notifications(int), mark_notification(uuid, notification_status, text), enqueue_order_notification(uuid, text) to service_role;
alter default privileges in schema public revoke execute on functions from public, anon;

-- ---------- storage ----------
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('brand', 'brand', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('invoices', 'invoices', false) on conflict (id) do nothing;

drop policy if exists "staff write public media" on storage.objects;
create policy "staff write public media" on storage.objects for insert to authenticated
  with check (bucket_id in ('product-images','brand') and public.is_staff());
drop policy if exists "staff update public media" on storage.objects;
create policy "staff update public media" on storage.objects for update to authenticated
  using (bucket_id in ('product-images','brand') and public.is_staff());
drop policy if exists "staff delete public media" on storage.objects;
create policy "staff delete public media" on storage.objects for delete to authenticated
  using (bucket_id in ('product-images','brand') and public.is_staff());
drop policy if exists "staff read invoices" on storage.objects;
create policy "staff read invoices" on storage.objects for select to authenticated
  using (bucket_id = 'invoices' and public.is_staff());

-- ---------- realtime for the CRM (RLS still applies) ----------
do $$ begin
  alter publication supabase_realtime add table orders;
exception when others then null; end $$;
do $$ begin
  alter publication supabase_realtime add table notification_queue;
exception when others then null; end $$;
