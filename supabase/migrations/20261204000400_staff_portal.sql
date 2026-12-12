-- Staff portal, stage 2: one login place for ALL employees (not marketing only). New permission families:
--   bookings.view / bookings.manage, support.messages, finance.view (read-only). Every check stays in the database (has_perm).
create or replace function public.staff_permission_catalog() returns text[] language sql immutable set search_path = '' as $$
  select array['marketing.view', 'marketing.campaigns', 'marketing.posts', 'marketing.approve', 'marketing.budget', 'marketing.links', 'marketing.results', 'bookings.view', 'bookings.manage', 'support.messages', 'finance.view']
$$;

-- bookings: list needs view (or manage), changing a status needs manage
create or replace function public.admin_list_bookings(
  p_status text default null, p_kind text default null, p_owner uuid default null,
  p_limit integer default 300, p_before timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select public.has_perm('bookings.view') or public.has_perm('bookings.manage')) then raise exception 'forbidden' using errcode = '42501'; end if;
  return (
    select coalesce(jsonb_agg(public.booking_to_json(x.b) order by (x.b).created_at desc), '[]'::jsonb)
      from (
        select b from public.bookings b
         where (case when p_status is null or p_status = '' then b.status <> 'pending_payment' else b.status::text = p_status end)
           and (p_kind  is null or p_kind  = '' or b.kind::text = p_kind)
           and (p_owner is null or b.owner_id = p_owner)
           and (p_before is null or b.created_at < p_before)
         order by b.created_at desc
         limit least(greatest(p_limit, 1), 1500)
      ) x
  );
end $$;
create or replace function public.admin_set_booking_status(p_id text, p_status public.booking_status, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_b public.bookings;
begin
  if not (select public.has_perm('bookings.manage')) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v_b from public.bookings where id = p_id for update;
  if not found then raise exception 'Booking not found' using errcode = 'P0002'; end if;
  if p_status = v_b.status then                       -- same status: just the note, never reset refund/earning flags
    update public.bookings set admin_note = coalesce(left(p_note, 1000), admin_note) where id = p_id;
    return;
  end if;
  update public.bookings
     set status = p_status,
         admin_note = coalesce(left(p_note, 1000), admin_note),
         needs_refund = case when p_status = 'cancelled' then (v_b.status = 'completed')
                             when p_status in ('refunded', 'completed', 'failed', 'pending_payment') then false
                             else needs_refund end,
         earning_void = case when p_status in ('cancelled', 'refunded') then (v_b.earned_at is not null)
                             when p_status = 'completed' then false else earning_void end,
         confirmed_at = case when p_status = 'completed' and v_b.confirmed_at is null then now() else confirmed_at end,
         expires_at = case when p_status = 'pending_payment' then expires_at else null end
   where id = p_id;
  perform public.audit('booking_status', 'booking', p_id, jsonb_build_object('from', v_b.status, 'to', p_status));
end $$;

-- contact messages: staff with support.messages can read / answer / delete them
create policy contact_staff on public.contact_messages for all to authenticated
  using ((select public.has_perm('support.messages'))) with check ((select public.has_perm('support.messages')));

-- finance (read-only overview for accountants)
create or replace function public.staff_finance_summary() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select public.has_perm('finance.view')) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'gross',        (select coalesce(sum(subtotal), 0) from public.bookings where status = 'completed'),
    'commission',   (select coalesce(sum(commission_amount), 0) from public.bookings where status = 'completed' and not earning_void),
    'owners_net',   (select coalesce(sum(owner_amount), 0) from public.bookings where status = 'completed' and not earning_void),
    'needs_refund', (select count(*) from public.bookings where needs_refund),
    'bookings',     (select count(*) from public.bookings where status = 'completed'),
    'payouts_open', (select coalesce(sum(amount), 0) from public.payouts where status = 'requested'),
    'by_month', (select coalesce(jsonb_agg(x order by x.m), '[]'::jsonb) from (
        select to_char(date_trunc('month', created_at), 'YYYY-MM') m, sum(subtotal) gross, sum(commission_amount) commission, count(*) bookings
          from public.bookings where status = 'completed' group by 1) x),
    'payouts', (select coalesce(jsonb_agg(p order by p.requested_at desc), '[]'::jsonb) from (
        select id, amount, status, method, requested_at, paid_at from public.payouts order by requested_at desc limit 100) p));
end $$;
grant execute on function public.staff_finance_summary() to authenticated;
