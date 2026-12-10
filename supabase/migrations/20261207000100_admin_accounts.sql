-- =====================================================================
-- Super admin: full control over every account (guest, partner, seller, staff, admin).
-- Run after 20261206000200_separate_accounts.sql.
-- =====================================================================
create or replace function public.admin_accounts_overview() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'total',     (select count(*) from public.accounts),
    'active',    (select count(*) from public.accounts where is_active),
    'suspended', (select count(*) from public.accounts where not is_active),
    'byType',    coalesce((select jsonb_object_agg(account_type, n) from (select account_type, count(*) n from public.accounts group by 1) q), '{}'::jsonb),
    'pendingPartners', (select count(*) from public.partner_accounts where not approved),
    'pendingSellers',  (select count(*) from public.seller_accounts where not approved));
end $$;

create or replace function public.admin_list_accounts(p_type text default null, p_q text default null, p_status text default null, p_limit int default 30, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_q text := nullif(btrim(coalesce(p_q, '')), ''); v_lim int := least(greatest(coalesce(p_limit, 30), 1), 100); v_total bigint; v_rows jsonb;
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_type is not null and p_type not in ('guest', 'partner', 'seller', 'staff', 'admin') then raise exception 'Unknown account type' using errcode = '22023'; end if;
  if v_q is not null then v_q := '%' || replace(replace(replace(lower(v_q), '\', '\\'), '%', '\%'), '_', '\_') || '%'; end if;
  select count(*) into v_total from public.accounts a
   where (p_type is null or a.account_type::text = p_type)
     and (p_status is null or (p_status = 'active') = a.is_active)
     and (v_q is null or lower(coalesce(a.email, '')) like v_q or lower(coalesce(a.display_name, '')) like v_q or coalesce(a.phone, '') like v_q);
  select coalesce(jsonb_agg(r order by (r->>'created_at') desc), '[]'::jsonb) into v_rows from (
    select jsonb_build_object('id', a.id, 'email', a.email, 'name', a.display_name, 'phone', a.phone, 'type', a.account_type, 'active', a.is_active, 'created_at', a.created_at,
             'lastSignIn', u.last_sign_in_at,
             'summary', case a.account_type
               when 'guest'   then (select jsonb_build_object('bookings', g.completed_bookings, 'spent', g.total_spent, 'tier', g.loyalty_tier) from public.guest_accounts g where g.user_id = a.id)
               when 'partner' then (select jsonb_build_object('business', p.business_name, 'approved', p.approved, 'kinds', p.owner_kinds, 'items', (select count(*) from public.properties x where x.owner_id = a.id and x.status <> 'archived')) from public.partner_accounts p where p.user_id = a.id)
               when 'seller'  then (select jsonb_build_object('approved', s.approved, 'code', s.seller_code, 'verified', s.seller_verified, 'flagged', s.seller_flagged) from public.seller_accounts s where s.user_id = a.id)
               when 'staff'   then (select jsonb_build_object('role', f.role_key, 'perms', coalesce(array_length(f.permissions, 1), 0), 'staffActive', f.is_active) from public.staff f where f.user_id = a.id)
               else '{}'::jsonb end) r
      from public.accounts a left join auth.users u on u.id = a.id
     where (p_type is null or a.account_type::text = p_type)
       and (p_status is null or (p_status = 'active') = a.is_active)
       and (v_q is null or lower(coalesce(a.email, '')) like v_q or lower(coalesce(a.display_name, '')) like v_q or coalesce(a.phone, '') like v_q)
     order by a.created_at desc limit v_lim offset greatest(coalesce(p_offset, 0), 0)) q;
  return jsonb_build_object('total', v_total, 'rows', v_rows);
end $$;

create or replace function public.admin_get_account(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare a public.accounts; u record; v jsonb;
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into a from public.accounts where id = p_id; if not found then raise exception 'Account not found' using errcode = 'P0002'; end if;
  select email_confirmed_at, last_sign_in_at, created_at, raw_app_meta_data->>'provider' as provider into u from auth.users where id = p_id;
  v := jsonb_build_object('id', a.id, 'email', a.email, 'name', a.display_name, 'phone', a.phone, 'type', a.account_type, 'active', a.is_active, 'created_at', a.created_at,
        'auth', jsonb_build_object('confirmed', u.email_confirmed_at is not null, 'lastSignIn', u.last_sign_in_at, 'provider', u.provider),
        'counts', jsonb_build_object('bookings', (select count(*) from public.bookings b where b.user_id = a.id), 'items', (select count(*) from public.properties x where x.owner_id = a.id and x.status <> 'archived'),
                                     'reviews', (select count(*) from public.reviews r where r.user_id = a.id)));
  if a.account_type = 'guest' then v := v || jsonb_build_object('data', (select to_jsonb(g) - 'user_id' from public.guest_accounts g where g.user_id = a.id));
  elsif a.account_type = 'partner' then v := v || jsonb_build_object('data', (select to_jsonb(p) - 'user_id' from public.partner_accounts p where p.user_id = a.id));
  elsif a.account_type = 'seller' then v := v || jsonb_build_object('data', (select to_jsonb(s) - 'user_id' from public.seller_accounts s where s.user_id = a.id));
  elsif a.account_type = 'staff' then v := v || jsonb_build_object('data', (select jsonb_build_object('role_key', f.role_key, 'permissions', f.permissions, 'is_active', f.is_active, 'note', f.note) from public.staff f where f.user_id = a.id));
  end if;
  return v;
end $$;

-- p keys (all optional): name, phone, active | guest: countryCode, loyaltyTier | partner: businessName, approved, ownerKinds[], commissionRate (%), maxItems
--                       | seller: fullName, approved, commissionRate (%), verified, flagged, depositOk, depositMax, dailyLimit
create or replace function public.admin_update_account(p_id uuid, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare a public.accounts; v_rate numeric;
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into a from public.accounts where id = p_id; if not found then raise exception 'Account not found' using errcode = 'P0002'; end if;
  if p ? 'name'  then update public.accounts set display_name = left(nullif(btrim(p->>'name'), ''), 120) where id = p_id; end if;
  if p ? 'phone' then update public.accounts set phone = left(nullif(btrim(p->>'phone'), ''), 30) where id = p_id; end if;
  if p ? 'active' then
    if p_id = (select auth.uid()) or a.account_type = 'admin' then raise exception 'This account cannot be suspended' using errcode = '23514'; end if;
    update public.accounts set is_active = (p->>'active')::boolean where id = p_id;
  end if;
  if p ? 'commissionRate' then v_rate := case when p->>'commissionRate' is null or p->>'commissionRate' = '' then null else (p->>'commissionRate')::numeric / 100 end; end if;
  if a.account_type = 'guest' then
    if p ? 'countryCode'  then update public.guest_accounts set country_code = left(nullif(btrim(p->>'countryCode'), ''), 8) where user_id = p_id; end if;
    if p ? 'loyaltyTier'  then update public.guest_accounts set loyalty_tier = (p->>'loyaltyTier')::smallint where user_id = p_id; end if;
  elsif a.account_type = 'partner' then
    if p ? 'businessName' and nullif(btrim(p->>'businessName'), '') is not null then update public.partner_accounts set business_name = left(btrim(p->>'businessName'), 200) where user_id = p_id; end if;
    if p ? 'approved'     then update public.partner_accounts set approved = (p->>'approved')::boolean where user_id = p_id; end if;
    if p ? 'ownerKinds'   then update public.partner_accounts set owner_kinds = (select coalesce(array_agg(x::public.property_kind), '{}') from jsonb_array_elements_text(p->'ownerKinds') x) where user_id = p_id; end if;
    if p ? 'commissionRate' then update public.partner_accounts set commission_rate = v_rate where user_id = p_id; end if;
    if p ? 'maxItems'     then update public.partner_accounts set max_items = nullif(p->>'maxItems', '')::int where user_id = p_id; end if;
  elsif a.account_type = 'seller' then
    if p ? 'fullName' and nullif(btrim(p->>'fullName'), '') is not null then update public.seller_accounts set full_name = left(btrim(p->>'fullName'), 200) where user_id = p_id; end if;
    if p ? 'approved'     then update public.seller_accounts set approved = (p->>'approved')::boolean, seller_code = case when (p->>'approved')::boolean then coalesce(seller_code, public.gen_seller_code()) else seller_code end where user_id = p_id; end if;
    if p ? 'commissionRate' then update public.seller_accounts set commission_rate = v_rate where user_id = p_id; end if;
    if p ? 'verified'     then update public.seller_accounts set seller_verified = (p->>'verified')::boolean where user_id = p_id; end if;
    if p ? 'flagged'      then update public.seller_accounts set seller_flagged = (p->>'flagged')::boolean where user_id = p_id; end if;
    if p ? 'depositOk'    then update public.seller_accounts set seller_deposit_ok = (p->>'depositOk')::boolean where user_id = p_id; end if;
    if p ? 'depositMax'   then update public.seller_accounts set seller_deposit_max_remaining = greatest((p->>'depositMax')::numeric, 0) where user_id = p_id; end if;
    if p ? 'dailyLimit'   then update public.seller_accounts set seller_daily_limit = greatest((p->>'dailyLimit')::numeric, 0) where user_id = p_id; end if;
  end if;
  perform public.audit('account_updated', 'account', p_id::text, p);
end $$;

grant execute on function public.admin_accounts_overview(), public.admin_list_accounts(text, text, text, int, int), public.admin_get_account(uuid), public.admin_update_account(uuid, jsonb) to authenticated;
