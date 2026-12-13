-- =====================================================================
-- Nightlife — STEP 2 of 2 (run after 20261203000100_nightlife_enum.sql).
-- A venue (disco / club / beach party) is a property of kind 'nightlife'. Its data JSON holds the events:
--   data.events = [ { id, title{}, date 'YYYY-MM-DD', doorsOpen 'HH:MM', startTime, image, description{}, lineup, dressCode, minAge,
--                     tickets: [ { id, name{}, type 'ticket'|'table', price (EGP, per ticket / per table), seats (people per table), capacity (0 = unlimited), perks{} } ] } ]
-- Booking payload: { type:'nightlife', nightlifeId, eventId, ticketId, quantity, date }  — the price, the date and the remaining capacity
-- are all decided here in the database, never by the browser.
-- Also: its own commission rate (platform_settings.commission_nightlife) and the owner console role 'nightlife_owner'.
-- Existing function bodies are patched in place (so whichever earlier migration defined them last, the result is consistent).
-- =====================================================================

alter table public.platform_settings
  add column if not exists commission_nightlife numeric(5,4) not null default 0.1000 check (commission_nightlife between 0 and 1);

alter table public.bookings drop constraint if exists bookings_kind_check;
alter table public.bookings add constraint bookings_kind_check check (kind in ('hotel', 'excursion', 'transfer', 'package', 'nightlife'));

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
    else '{}'::public.property_kind[]
  end
$$;

create or replace function public.console_role_kinds(p_role text)
returns public.property_kind[] language sql immutable set search_path = '' as $$
  select case p_role
    when 'hotels_owner'      then array['hotel']::public.property_kind[]
    when 'trips_owner'       then array['excursion']::public.property_kind[]
    when 'packages_owner'    then array['package']::public.property_kind[]
    when 'transfers_owner'   then array['transfer']::public.property_kind[]
    when 'restaurants_owner' then array['restaurant']::public.property_kind[]
    when 'nightlife_owner'   then array['nightlife']::public.property_kind[]
    else null
  end
$$;

create or replace function public.owner_kind_type(k text)
returns text language sql immutable set search_path = '' as $$
  select case k when 'hotel' then 'Hotel' when 'excursion' then 'Trip Supplier' when 'transfer' then 'Transfer' when 'restaurant' then 'Restaurant'
                when 'nightlife' then 'Nightlife' when 'package' then 'Package Partner' end
$$;

-- ---- patch every function that lists the booking types / maps a kind to its commission or its owner role ------------------------------
do $$
declare r record; d text; n text;
begin
  for r in select p.oid from pg_proc p join pg_namespace s on s.oid = p.pronamespace
            where s.nspname = 'public' and p.prokind = 'f'
              and (p.prosrc like '%''excursion'', ''transfer'', ''package'')%' or p.prosrc like '%then commission_package%'
                   or p.prosrc like '%when ''package'' then ''packages_owner''%' or p.prosrc like '%when ''package'' then ''packageId''%'
                   or p.prosrc like '%when ''package'' then ''packages''%')
  loop
    d := pg_get_functiondef(r.oid); n := d;
    n := replace(n, '''excursion'', ''transfer'', ''package'')', '''excursion'', ''transfer'', ''package'', ''nightlife'')');
    n := replace(n, 'when ''package'' then commission_package', 'when ''package'' then commission_package when ''nightlife'' then commission_nightlife');
    n := replace(n, 'when ''package'' then ''packages_owner''', 'when ''package'' then ''packages_owner'' when ''nightlife'' then ''nightlife_owner''');
    n := replace(n, 'when ''package'' then ''packageId''', 'when ''package'' then ''packageId'' when ''nightlife'' then ''nightlifeId''');
    n := replace(n, 'when ''package'' then ''packages''', 'when ''package'' then ''packages'' when ''nightlife'' then ''nightlife''');
    if n <> d then execute n; end if;
  end loop;
end $$;

-- ---- compute_booking_price: the nightlife branch --------------------------------------------------------------------------------------
do $$
declare d text; n text; b text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.proname = 'compute_booking_price';
  b := $b$  elsif v_type = 'nightlife' then
    -- one event of the venue, one ticket / table type, a quantity; the date comes from the event (the browser's copy must match)
    declare
      v_ev jsonb; v_tk jsonb; v_q integer; v_cap integer; v_sold integer;
    begin
      select e into v_ev from jsonb_array_elements(case when jsonb_typeof(item->'events') = 'array' then item->'events' else '[]'::jsonb end) e
       where e->>'id' = p->>'eventId' limit 1;
      if v_ev is null then raise exception 'Event not found' using errcode = 'P0001', detail = 'event_missing'; end if;
      select t into v_tk from jsonb_array_elements(case when jsonb_typeof(v_ev->'tickets') = 'array' then v_ev->'tickets' else '[]'::jsonb end) t
       where t->>'id' = p->>'ticketId' limit 1;
      if v_tk is null or jsonb_typeof(v_tk->'price') <> 'number' then raise exception 'Ticket not found' using errcode = 'P0001', detail = 'ticket_missing'; end if;
      if coalesce(v_ev->>'date', '') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Event has no date' using errcode = 'P0001'; end if;
      v_in := (v_ev->>'date')::date;
      if v_in < v_today then raise exception 'This event has already passed' using errcode = 'P0001', detail = 'event_past'; end if;
      if coalesce(p->>'date', '') <> v_ev->>'date' then raise exception 'Invalid or past date' using errcode = '22023'; end if;
      if coalesce(v_ev->>'soldOut', 'false') = 'true' or coalesce(v_tk->>'soldOut', 'false') = 'true' then
        raise exception 'Sold out' using errcode = 'P0001', detail = 'sold_out';
      end if;
      v_q := public._req_int(p->>'quantity', 1, 20, 'quantity');
      v_cap := coalesce(nullif(v_tk->>'capacity', '')::numeric, 0)::integer;
      if v_cap > 0 then
        select coalesce(sum(case when (b.data->>'quantity') ~ '^[0-9]+$' then (b.data->>'quantity')::integer else 1 end), 0) into v_sold
          from public.bookings b
         where b.property_id = p->>'nightlifeId' and b.kind = 'nightlife'
           and b.data->>'eventId' = p->>'eventId' and b.data->>'ticketId' = p->>'ticketId'
           and (b.status = 'completed' or (b.status = 'pending_payment' and b.expires_at > now()))
           and b.id is distinct from p->>'id';
        if v_sold + v_q > v_cap then
          raise exception 'Not enough places left' using errcode = 'P0001', detail = 'sold_out', hint = greatest(0, v_cap - v_sold)::text;
        end if;
      end if;
      v_subtotal := (v_tk->>'price')::numeric * v_q;
    end;
$b$;
  n := replace(d, E'  else\n    if jsonb_typeof(item->''price'') <> ''number'' then', b || E'  else\n    if jsonb_typeof(item->''price'') <> ''number'' then');
  if n = d then raise exception 'compute_booking_price patch point not found'; end if;
  execute n;
end $$;

-- capacity is checked under a per-venue lock so two guests cannot take the last places at the same moment
do $$
declare d text; n text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.proname = 'create_booking';
  n := replace(d, '  v_price := public.compute_booking_price(p, v_prop.data);',
                  E'  if v_type = ''nightlife'' then perform pg_advisory_xact_lock(hashtext(''nl:'' || v_prop.id)); end if;\n  v_price := public.compute_booking_price(p, v_prop.data);');
  if n = d then raise exception 'create_booking patch point not found'; end if;
  execute n;
end $$;

-- public availability for the booking page: places left per ticket of every upcoming event of a venue (no personal data)
create or replace function public.nightlife_availability(p_venue text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(k, sold), '{}'::jsonb) from (
    select (b.data->>'eventId') || '|' || (b.data->>'ticketId') as k,
           sum(case when (b.data->>'quantity') ~ '^[0-9]+$' then (b.data->>'quantity')::integer else 1 end) as sold
      from public.bookings b
     where b.property_id = p_venue and b.kind = 'nightlife'
       and (b.status = 'completed' or (b.status = 'pending_payment' and b.expires_at > now()))
     group by 1) x
$$;
grant execute on function public.nightlife_availability(text) to anon, authenticated;

-- commission setting for nightlife (a sixth value; the older 5-argument version is dropped so the RPC name stays unambiguous)
drop function if exists public.admin_update_settings(numeric, numeric, numeric, numeric, numeric);
create or replace function public.admin_update_settings(p_hotel numeric, p_excursion numeric, p_transfer numeric, p_min_payout numeric, p_package numeric default null, p_nightlife numeric default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_pkg numeric; v_nl numeric;
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  select coalesce(p_package, commission_package * 100), coalesce(p_nightlife, commission_nightlife * 100) into v_pkg, v_nl from public.platform_settings where id = 1;
  if least(p_hotel, p_excursion, p_transfer, v_pkg, v_nl) < 0 or greatest(p_hotel, p_excursion, p_transfer, v_pkg, v_nl) > 100 or p_min_payout < 0 then
    raise exception 'Invalid values' using errcode = '22023';
  end if;
  update public.platform_settings
     set commission_hotel = p_hotel / 100, commission_excursion = p_excursion / 100, commission_transfer = p_transfer / 100,
         commission_package = v_pkg / 100, commission_nightlife = v_nl / 100, min_payout = p_min_payout, updated_at = now()
   where id = 1;
  perform public.audit('settings', 'platform', '1', jsonb_build_object('hotel', p_hotel, 'excursion', p_excursion, 'transfer', p_transfer, 'package', v_pkg, 'nightlife', v_nl, 'min_payout', p_min_payout));
end $$;
grant execute on function public.admin_update_settings(numeric, numeric, numeric, numeric, numeric, numeric) to authenticated;

notify pgrst, 'reload schema';
