-- =====================================================================
-- Photographers — STEP 2 of 2 (run after 20261213000100_photographers_enum.sql).
-- A photographer is a property of kind 'photographer'. Its data JSON holds the packages:
--   data.packages = [ { id, name{}, hours, photos, price (EGP, per session), image, perks{} } ]
-- Booking payload: { type:'photographer', photographerId, packageId, quantity:1, date, time, place, requests, participants }
-- The price is decided here in the database from the package, never by the browser.
-- Also: its own commission rate (platform_settings.commission_photographer), the owner console role 'photographers_owner'
-- and the partner signup type "Photographer". Patched in place on top of whatever the earlier migrations left (nightlife is the latest).
-- =====================================================================

alter table public.platform_settings
  add column if not exists commission_photographer numeric(5,4) not null default 0.1000 check (commission_photographer between 0 and 1);

alter table public.bookings drop constraint if exists bookings_kind_check;
alter table public.bookings add constraint bookings_kind_check check (kind in ('hotel', 'excursion', 'transfer', 'package', 'nightlife', 'photographer'));

create or replace function public.partner_type_kinds(t text)
returns public.property_kind[] language sql immutable set search_path = '' as $$
  select case lower(coalesce(t, ''))
    when 'hotel'         then array['hotel']::public.property_kind[]
    when 'hotels'        then array['hotel']::public.property_kind[]
    when 'trips'         then array['excursion']::public.property_kind[]
    when 'trip'          then array['excursion']::public.property_kind[]
    when 'trip supplier' then array['excursion']::public.property_kind[]
    when 'excursion'     then array['excursion']::public.property_kind[]
    when 'excursions'    then array['excursion']::public.property_kind[]
    when 'tour'          then array['excursion']::public.property_kind[]
    when 'transfer'      then array['transfer']::public.property_kind[]
    when 'transfers'     then array['transfer']::public.property_kind[]
    when 'package'       then array['package']::public.property_kind[]
    when 'packages'      then array['package']::public.property_kind[]
    when 'honeymoon'     then array['package']::public.property_kind[]
    when 'restaurant'    then array['restaurant']::public.property_kind[]
    when 'restaurants'   then array['restaurant']::public.property_kind[]
    when 'nightlife'     then array['nightlife']::public.property_kind[]
    when 'night life'    then array['nightlife']::public.property_kind[]
    when 'disco'         then array['nightlife']::public.property_kind[]
    when 'club'          then array['nightlife']::public.property_kind[]
    when 'photographer'  then array['photographer']::public.property_kind[]
    when 'photographers' then array['photographer']::public.property_kind[]
    when 'photography'   then array['photographer']::public.property_kind[]
    else '{}'::public.property_kind[]
  end
$$;

create or replace function public.console_role_kinds(p_role text)
returns public.property_kind[] language sql immutable set search_path = '' as $$
  select case p_role
    when 'hotels_owner'        then array['hotel']::public.property_kind[]
    when 'trips_owner'         then array['excursion']::public.property_kind[]
    when 'packages_owner'      then array['package']::public.property_kind[]
    when 'transfers_owner'     then array['transfer']::public.property_kind[]
    when 'restaurants_owner'   then array['restaurant']::public.property_kind[]
    when 'nightlife_owner'     then array['nightlife']::public.property_kind[]
    when 'photographers_owner' then array['photographer']::public.property_kind[]
    else null
  end
$$;

create or replace function public.owner_kind_type(k text)
returns text language sql immutable set search_path = '' as $$
  select case k when 'hotel' then 'Hotel' when 'excursion' then 'Trip Supplier' when 'transfer' then 'Transfer' when 'restaurant' then 'Restaurant'
                when 'nightlife' then 'Nightlife' when 'photographer' then 'Photographer' when 'package' then 'Package Partner' end
$$;

-- ---- patch every function that lists the booking types / maps a kind to its commission, owner role, id key or table ---------------------
do $$
declare r record; d text; n text;
begin
  for r in select p.oid from pg_proc p join pg_namespace s on s.oid = p.pronamespace
            where s.nspname = 'public' and p.prokind = 'f'
              and (p.prosrc like '%''transfer'', ''package'', ''nightlife'')%' or p.prosrc like '%when ''nightlife'' then commission_nightlife%'
                   or p.prosrc like '%when ''nightlife'' then ''nightlife_owner''%' or p.prosrc like '%when ''nightlife'' then ''nightlifeId''%'
                   or p.prosrc like '%when ''nightlife'' then ''nightlife''%')
  loop
    d := pg_get_functiondef(r.oid); n := d;
    n := replace(n, '''transfer'', ''package'', ''nightlife'')', '''transfer'', ''package'', ''nightlife'', ''photographer'')');
    n := replace(n, 'when ''nightlife'' then commission_nightlife', 'when ''nightlife'' then commission_nightlife when ''photographer'' then commission_photographer');
    n := replace(n, 'when ''nightlife'' then ''nightlife_owner''', 'when ''nightlife'' then ''nightlife_owner'' when ''photographer'' then ''photographers_owner''');
    n := replace(n, 'when ''nightlife'' then ''nightlifeId''', 'when ''nightlife'' then ''nightlifeId'' when ''photographer'' then ''photographerId''');
    n := replace(n, 'when ''nightlife'' then ''nightlife''', 'when ''nightlife'' then ''nightlife'' when ''photographer'' then ''photographers''');
    if n <> d then execute n; end if;
  end loop;
end $$;

-- ---- compute_booking_price: the photographer branch ------------------------------------------------------------------------------------
do $$
declare d text; n text; b text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.proname = 'compute_booking_price';
  b := $b$  elsif v_type = 'photographer' then
    -- one package of the photographer, one session at a future date; the price is the package price (per session, not per person)
    declare
      v_pk jsonb;
    begin
      select e into v_pk from jsonb_array_elements(case when jsonb_typeof(item->'packages') = 'array' then item->'packages' else '[]'::jsonb end) e
       where e->>'id' = p->>'packageId' limit 1;
      if v_pk is null or jsonb_typeof(v_pk->'price') <> 'number' or (v_pk->>'price')::numeric <= 0 then
        raise exception 'Package not found' using errcode = 'P0001', detail = 'package_missing';
      end if;
      if coalesce(p->>'date', '') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Invalid or past date' using errcode = '22023'; end if;
      v_in := (p->>'date')::date;
      if v_in < v_today then raise exception 'Invalid or past date' using errcode = '22023'; end if;
      v_subtotal := (v_pk->>'price')::numeric;
    end;
$b$;
  n := replace(d, E'  else\n    if jsonb_typeof(item->''price'') <> ''number'' then', b || E'  else\n    if jsonb_typeof(item->''price'') <> ''number'' then');
  if n = d then raise exception 'compute_booking_price patch point not found'; end if;
  execute n;
end $$;

-- one profile per photographer account, like a hotel / restaurant / venue (the admin can raise the cap per account)
do $$
declare d text; n text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.proname = 'properties_enforce_limit';
  n := replace(d, '(''hotel'', ''restaurant'', ''nightlife'')', '(''hotel'', ''restaurant'', ''nightlife'', ''photographer'')');
  if n = d then raise exception 'properties_enforce_limit patch point not found'; end if;
  execute n;
end $$;

-- guide-mode reviews may be about a photographer
alter table public.guide_reviews drop constraint if exists guide_reviews_item_kind_check;
alter table public.guide_reviews add constraint guide_reviews_item_kind_check
  check (item_kind in ('platform','excursion','hotel','transfer','restaurant','nightlife','photographer','package'));
do $$
declare r record; d text; n text;
begin
  for r in select p.oid from pg_proc p join pg_namespace s on s.oid = p.pronamespace
            where s.nspname = 'public' and p.prokind = 'f' and p.prosrc like '%''restaurant'',''nightlife'',''package'')%'
  loop
    d := pg_get_functiondef(r.oid);
    n := replace(d, '''restaurant'',''nightlife'',''package'')', '''restaurant'',''nightlife'',''photographer'',''package'')');
    if n <> d then execute n; end if;
  end loop;
end $$;

-- commission setting for photographers (a seventh value; the older 6-argument version is dropped so the RPC name stays unambiguous)
drop function if exists public.admin_update_settings(numeric, numeric, numeric, numeric, numeric, numeric);
create or replace function public.admin_update_settings(p_hotel numeric, p_excursion numeric, p_transfer numeric, p_min_payout numeric, p_package numeric default null, p_nightlife numeric default null, p_photographer numeric default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_pkg numeric; v_nl numeric; v_ph numeric;
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  select coalesce(p_package, commission_package * 100), coalesce(p_nightlife, commission_nightlife * 100), coalesce(p_photographer, commission_photographer * 100)
    into v_pkg, v_nl, v_ph from public.platform_settings where id = 1;
  if least(p_hotel, p_excursion, p_transfer, v_pkg, v_nl, v_ph) < 0 or greatest(p_hotel, p_excursion, p_transfer, v_pkg, v_nl, v_ph) > 100 or p_min_payout < 0 then
    raise exception 'Invalid values' using errcode = '22023';
  end if;
  update public.platform_settings
     set commission_hotel = p_hotel / 100, commission_excursion = p_excursion / 100, commission_transfer = p_transfer / 100,
         commission_package = v_pkg / 100, commission_nightlife = v_nl / 100, commission_photographer = v_ph / 100, min_payout = p_min_payout, updated_at = now()
   where id = 1;
  perform public.audit('settings', 'platform', '1', jsonb_build_object('hotel', p_hotel, 'excursion', p_excursion, 'transfer', p_transfer, 'package', v_pkg, 'nightlife', v_nl, 'photographer', v_ph, 'min_payout', p_min_payout));
end $$;
grant execute on function public.admin_update_settings(numeric, numeric, numeric, numeric, numeric, numeric, numeric) to authenticated;

notify pgrst, 'reload schema';
