-- Super admin controls: (1) every owner can be switched to the booking system manually, even without a request;
-- (2) items owned by "Discover Sharm" itself (properties.owner_id is null) get a per-item booking switch.
-- The site stays a guide: anything not bookable shows no prices and no booking.

create or replace function public.admin_list_owner_booking()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'userId', pa.user_id, 'businessName', pa.business_name, 'name', p.display_name, 'email', p.email,
      'enabled', pa.booking_enabled,
      'items', (select count(*) from public.properties x where x.owner_id = pa.user_id and x.status <> 'archived')
    ) order by pa.booking_enabled desc, pa.created_at desc)
    from public.partner_accounts pa join public.profiles p on p.id = pa.user_id), '[]'::jsonb);
end $$;
revoke all on function public.admin_list_owner_booking() from public, anon;
grant execute on function public.admin_list_owner_booking() to authenticated;

-- one platform-owned item (no owner) -> bookable on / off
create or replace function public.admin_set_property_bookable(p_id text, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.properties set bookable = p_enabled where id = p_id and owner_id is null;
  if not found then raise exception 'Only items owned by Discover Sharm can be switched here' using errcode = 'P0002'; end if;
  perform public.audit('property_bookable_' || case when p_enabled then 'on' else 'off' end, 'property', p_id, '{}'::jsonb);
end $$;
revoke all on function public.admin_set_property_bookable(text, boolean) from public, anon;
grant execute on function public.admin_set_property_bookable(text, boolean) to authenticated;
notify pgrst, 'reload schema';
