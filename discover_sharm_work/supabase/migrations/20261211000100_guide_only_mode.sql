-- "Guide only" site mode (super admin → site settings → نمط الموقع): site_settings.value.mode = 'guide' | 'full'.
-- In guide mode the website hides prices and the whole booking system; this makes the database refuse NEW bookings too,
-- so nobody can book by calling the API directly. Existing bookings, payments and refunds are untouched.
create or replace function public.guard_disabled_sections() returns trigger language plpgsql security definer set search_path = '' as $$
declare s jsonb; k text; m text;
begin
  select value -> 'sections', value ->> 'mode' into s, m from public.site_settings where id = 1;
  if coalesce(m, 'full') = 'guide' then
    raise exception 'الموقع دليل سياحي فقط حاليًا — الحجز غير متاح' using errcode = 'P0001', detail = 'guide_only';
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
