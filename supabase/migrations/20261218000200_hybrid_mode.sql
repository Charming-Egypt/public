-- Site mode 'hybrid' = tourist guide + the items booking was switched on for (properties.bookable).
--   'guide'  : no bookings at all.   'hybrid': a booking is accepted only for a bookable item.   'full': everything is bookable.
create or replace function public.guard_disabled_sections() returns trigger language plpgsql security definer set search_path = '' as $$
declare s jsonb; k text; m text;
begin
  select value -> 'sections', value ->> 'mode' into s, m from public.site_settings where id = 1;
  if coalesce(m, 'full') = 'guide'
     or (m = 'hybrid' and not exists (select 1 from public.properties p where p.id = new.property_id and p.bookable)) then
    raise exception 'الحجز غير متاح لهذا العنصر — الموقع دليل سياحي' using errcode = 'P0001', detail = 'guide_only';
  end if;
  k := case new.kind::text when 'hotel' then 'hotels' when 'excursion' then 'excursions' when 'package' then 'packages' when 'transfer' then 'transfers' else null end;
  if k is null then return new; end if;
  if (k = 'hotels' and coalesce(s ->> 'hotels', 'false') <> 'true') or (k <> 'hotels' and coalesce(s ->> k, 'true') = 'false') then
    raise exception 'هذا القسم مقفول حاليًا — مش متاح حجزه' using errcode = 'P0001', detail = 'section_disabled';
  end if;
  return new;
end $$;
revoke all on function public.guard_disabled_sections() from public, anon, authenticated;
notify pgrst, 'reload schema';
