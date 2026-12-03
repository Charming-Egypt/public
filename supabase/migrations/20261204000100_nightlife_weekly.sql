-- Nightlife — weekly recurring events.
-- An event is either one-off ({ date }) or weekly ({ repeat:'weekly', weekday: 0..6 }, 0 = Sunday). A weekly event is booked for a
-- chosen occurrence date (today .. +90 days) whose weekday matches; capacity is counted per date.
do $$
declare d text; n text; a text; b text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.proname = 'compute_booking_price';
  a := E'      if coalesce(v_ev->>''date'', '''') !~ ''^\\d{4}-\\d{2}-\\d{2}$'' then raise exception ''Event has no date'' using errcode = ''P0001''; end if;\n'
    || E'      v_in := (v_ev->>''date'')::date;\n'
    || E'      if v_in < v_today then raise exception ''This event has already passed'' using errcode = ''P0001'', detail = ''event_past'';  end if;\n';
  -- (the exact original text is matched below by a looser pattern if the spacing differs)
  b := E'      if coalesce(v_ev->>''repeat'', '''') = ''weekly'' then\n'
    || E'        if coalesce(p->>''date'', '''') !~ ''^\\d{4}-\\d{2}-\\d{2}$'' then raise exception ''Invalid or past date'' using errcode = ''22023''; end if;\n'
    || E'        v_in := (p->>''date'')::date;\n'
    || E'        if v_in < v_today or v_in > v_today + 90 or extract(dow from v_in)::integer is distinct from nullif(v_ev->>''weekday'', '''')::integer then\n'
    || E'          raise exception ''Invalid or past date'' using errcode = ''22023''; end if;\n'
    || E'      else\n';
  n := regexp_replace(d, E'      if coalesce\\(v_ev->>''date'', ''''\\) !~[^\\n]*\\n      v_in := \\(v_ev->>''date''\\)::date;\\n      if v_in < v_today[^\\n]*\\n      if coalesce\\(p->>''date'', ''''\\) <> v_ev->>''date'' then[^\\n]*\\n',
        replace(b, '\', '\\') || E'        if coalesce(v_ev->>''date'', '''') !~ ''^\\d{4}-\\d{2}-\\d{2}$'' then raise exception ''Event has no date'' using errcode = ''P0001''; end if;\n'
        || E'        v_in := (v_ev->>''date'')::date;\n'
        || E'        if v_in < v_today then raise exception ''This event has already passed'' using errcode = ''P0001'', detail = ''event_past''; end if;\n'
        || E'        if coalesce(p->>''date'', '''') <> v_ev->>''date'' then raise exception ''Invalid or past date'' using errcode = ''22023''; end if;\n      end if;\n');
  if n = d then raise exception 'nightlife date check not found'; end if;
  -- capacity per occurrence date
  d := n;
  n := replace(d, E'and b.data->>''eventId'' = p->>''eventId'' and b.data->>''ticketId'' = p->>''ticketId''',
                  E'and b.data->>''eventId'' = p->>''eventId'' and b.data->>''ticketId'' = p->>''ticketId'' and b.data->>''date'' = p->>''date''');
  if n = d then raise exception 'nightlife capacity check not found'; end if;
  execute n;
end $$;

-- places taken, keyed "eventId|ticketId|date"
create or replace function public.nightlife_availability(p_venue text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(k, sold), '{}'::jsonb) from (
    select (b.data->>'eventId') || '|' || (b.data->>'ticketId') || '|' || coalesce(b.data->>'date', '') as k,
           sum(case when (b.data->>'quantity') ~ '^[0-9]+$' then (b.data->>'quantity')::integer else 1 end) as sold
      from public.bookings b
     where b.property_id = p_venue and b.kind = 'nightlife'
       and (b.status = 'completed' or (b.status = 'pending_payment' and b.expires_at > now()))
     group by 1) x
$$;
grant execute on function public.nightlife_availability(text) to anon, authenticated;
