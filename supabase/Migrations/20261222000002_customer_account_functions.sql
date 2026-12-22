-- Restricted server-side account/order linking helpers.
-- Only service_role may execute these functions; never call them from browser JS directly.

create or replace function public.create_customer_account_profile(
  p_user_id uuid, p_name text, p_phone text, p_username text, p_email text
) returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_customer public.customers; v_profile public.customer_profiles; v_norm text;
begin
  if p_user_id is null or length(btrim(coalesce(p_name,''))) < 2
     or p_username !~ '^[A-Za-z0-9_.-]{3,30}$' then
    raise exception 'INVALID_PROFILE';
  end if;
  v_norm := public.normalize_phone(p_phone);
  if v_norm is null then raise exception 'INVALID_PHONE'; end if;

  -- A pre-existing phone record is never auto-claimed. Staff must verify ownership first.
  select * into v_customer from public.customers where phone = v_norm;
  if found then raise exception 'EXISTING_CUSTOMER_REQUIRES_STAFF_VERIFICATION'; end if;

  insert into public.customers(name, phone, email)
  values (btrim(p_name), v_norm, lower(btrim(p_email)))
  returning * into v_customer;

  insert into public.loyalty_accounts(customer_id) values (v_customer.id)
  on conflict (customer_id) do nothing;

  -- This retains the currently configured welcome-stamp rule (currently two), not a new points model.
  if (select welcome_stamps from public.settings where id = 1) > 0 then
    insert into public.loyalty_transactions(customer_id, type, stamps, note)
    select v_customer.id, 'WELCOME', welcome_stamps, 'Welcome stamps for registered account'
    from public.settings where id = 1
    on conflict do nothing;
    perform public.apply_stamps(v_customer.id,
      (select welcome_stamps from public.settings where id = 1), 'WELCOME');
  end if;

  insert into public.customer_profiles(user_id, customer_id, username)
  values (p_user_id, v_customer.id, btrim(p_username))
  returning * into v_profile;

  return jsonb_build_object('customer_id', v_customer.id, 'username', v_profile.username);
exception
  when unique_violation then raise exception 'USERNAME_OR_PHONE_ALREADY_USED';
end $$;

create or replace function public.attach_order_to_customer_account(p_order_id uuid, p_user_id uuid)
returns boolean
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_customer_id uuid;
begin
  select customer_id into v_customer_id from public.customer_profiles where user_id = p_user_id;
  if v_customer_id is null then return false; end if;
  update public.orders set account_user_id = p_user_id
  where id = p_order_id and customer_id = v_customer_id
    and (account_user_id is null or account_user_id = p_user_id);
  return found;
end $$;

create or replace function public.staff_claim_customer_orders(p_user_id uuid, p_customer_id uuid)
returns integer
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare n integer;
begin
  if not public.is_staff() then raise exception 'NOT_AUTHORISED'; end if;
  if not exists (select 1 from public.customer_profiles where user_id = p_user_id) then
    raise exception 'ACCOUNT_PROFILE_NOT_FOUND';
  end if;
  if exists (select 1 from public.customer_profiles where user_id = p_user_id and customer_id <> p_customer_id) then
    raise exception 'ACCOUNT_ALREADY_LINKED';
  end if;
  -- Only claim guest records belonging to exactly the verified customer row.
  update public.orders set account_user_id = p_user_id
  where customer_id = p_customer_id and account_user_id is null;
  get diagnostics n = row_count;
  insert into public.customer_order_claims(user_id, customer_id, verification_method, verified_by)
  values (p_user_id, p_customer_id, 'STAFF_VERIFIED', auth.uid())
  on conflict (user_id, customer_id) do nothing;
  return n;
end $$;

revoke all on function public.create_customer_account_profile(uuid,text,text,text,text) from public, anon, authenticated;
revoke all on function public.attach_order_to_customer_account(uuid,uuid) from public, anon, authenticated;
revoke all on function public.staff_claim_customer_orders(uuid,uuid) from public, anon;
grant execute on function public.create_customer_account_profile(uuid,text,text,text,text) to service_role;
grant execute on function public.attach_order_to_customer_account(uuid,uuid) to service_role;
grant execute on function public.staff_claim_customer_orders(uuid,uuid) to authenticated;
