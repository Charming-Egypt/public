-- One place per owner account (hotel / restaurant / nightlife) unless the admin raises the cap (profiles.max_items).
create or replace function public.properties_enforce_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_limit integer;
  v_count integer;
begin
  if new.owner_id is null or (select public.is_super_admin()) then return new; end if;
  select max_items into v_limit from public.profiles where id = new.owner_id;
  v_limit := coalesce(v_limit, case when new.kind in ('hotel', 'restaurant', 'nightlife') then 1 end);
  if v_limit is null then return new; end if;
  select count(*) into v_count from public.properties where owner_id = new.owner_id and kind = new.kind and status <> 'archived';
  if v_count >= v_limit then
    raise exception 'Listing limit reached (%)', v_limit using errcode = 'P0001', detail = 'limit_reached';
  end if;
  return new;
end $$;

-- the admin sets the cap per account (null = the default above)
drop function if exists public.admin_update_owner(uuid, text, text, text, numeric, boolean);
create or replace function public.admin_update_owner(
  p_user uuid, p_name text default null, p_phone text default null, p_role text default null,
  p_commission numeric default null, p_set_commission boolean default false,
  p_max_items integer default null, p_set_max boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_seller boolean := (p_role = 'seller');
  v_kinds public.property_kind[] := case when p_role = 'seller' then '{}'::public.property_kind[] else public.console_role_kinds(p_role) end;
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_role is not null and p_role <> '' and v_kinds is null then raise exception 'Unknown role' using errcode = '22023'; end if;
  if p_set_commission and p_commission is not null and (p_commission < 0 or p_commission > 100) then
    raise exception 'Invalid commission' using errcode = '22023';
  end if;
  if p_set_max and p_max_items is not null and (p_max_items < 1 or p_max_items > 1000) then
    raise exception 'Invalid max items' using errcode = '22023';
  end if;
  update public.profiles
     set display_name = coalesce(nullif(left(btrim(p_name), 120), ''), display_name),
         phone = coalesce(nullif(left(btrim(p_phone), 30), ''), phone),
         role = case when v_seller then 'user'::public.user_role when v_kinds is not null then 'owner'::public.user_role else role end,
         owner_kinds = coalesce(v_kinds, owner_kinds),
         is_seller = case when p_role is null or p_role = '' then is_seller else v_seller end,
         seller_code = case when v_seller and seller_code is null then public.gen_seller_code() else seller_code end,
         commission_rate = case when p_set_commission then p_commission / 100 else commission_rate end,
         max_items = case when p_set_max then p_max_items else max_items end
   where id = p_user and role <> 'super_admin';
  if not found then raise exception 'User not found' using errcode = 'P0002'; end if;
  perform public.audit('owner_updated', 'profile', p_user::text, jsonb_build_object('role', p_role, 'commission', p_commission, 'max_items', p_max_items));
end $$;
grant execute on function public.admin_update_owner(uuid, text, text, text, numeric, boolean, integer, boolean) to authenticated;
