-- Staff portal, stage 3: customers, sellers and catalog for staff.
--   customers.view  : read the customer list          sellers.view : risk signals, applications, reports (read)
--   sellers.manage  : decide applications, controls, resolve reports      catalog.manage : edit + publish catalog content
-- (catalog writes also go through the content Worker, which reads these permissions — see workers/content-worker.js)
create or replace function public.staff_permission_catalog() returns text[] language sql immutable set search_path = '' as $$
  select array['marketing.view', 'marketing.campaigns', 'marketing.posts', 'marketing.approve', 'marketing.budget', 'marketing.links', 'marketing.results', 'bookings.view', 'bookings.manage', 'support.messages', 'finance.view', 'customers.view', 'sellers.view', 'sellers.manage', 'catalog.manage']
$$;

create policy profiles_staff_read on public.profiles for select to authenticated
  using ((select public.has_perm('customers.view') or public.has_perm('sellers.view') or public.has_perm('sellers.manage') or public.has_perm('catalog.manage')));
create policy site_content_staff on public.site_content for all to authenticated
  using ((select public.has_perm('catalog.manage'))) with check ((select public.has_perm('catalog.manage')));

create or replace function public.admin_list_seller_applications(p_status text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select public.has_perm('sellers.view') or public.has_perm('sellers.manage')) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', a.id, 'userId', a.user_id, 'fullName', a.full_name, 'phone', a.phone, 'whatsapp', a.whatsapp,
             'city', a.city, 'experience', a.experience, 'channels', a.channels, 'link', a.link, 'message', a.message,
             'email', pr.email, 'accountName', pr.display_name, 'completedBookings', pr.completed_bookings,
             'documents', (select coalesce(jsonb_agg(jsonb_build_object('name', d->>'name')), '[]'::jsonb) from jsonb_array_elements(a.documents) d),
             'status', a.status, 'adminNote', a.admin_note, 'createdAt', a.created_at, 'reviewedAt', a.reviewed_at) order by a.created_at desc)
      from public.seller_applications a join public.profiles pr on pr.id = a.user_id
     where p_status is null or a.status = p_status
  ), '[]'::jsonb);
end $$;

create or replace function public.admin_get_seller_application(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v public.seller_applications;
begin
  if not (select public.has_perm('sellers.view') or public.has_perm('sellers.manage')) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v from public.seller_applications where id = p_id;
  if not found then raise exception 'Application not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('id', v.id, 'fullName', v.full_name, 'documents', v.documents);
end $$;

create or replace function public.admin_decide_seller_application(p_id uuid, p_approve boolean, p_note text default null, p_commission numeric default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_a public.seller_applications;
begin
  if not (select public.has_perm('sellers.manage')) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_commission is not null and (p_commission < 0 or p_commission > 100) then raise exception 'Invalid commission' using errcode = '22023'; end if;
  select * into v_a from public.seller_applications where id = p_id for update;
  if not found then raise exception 'Application not found' using errcode = 'P0002'; end if;
  if p_approve then
    update public.profiles
       set is_seller = true,
           seller_code = coalesce(seller_code, public.gen_seller_code()),
           commission_rate = case when p_commission is not null then p_commission / 100 else commission_rate end
     where id = v_a.user_id and role <> 'super_admin';
    if not found then raise exception 'User not found' using errcode = 'P0002'; end if;
    insert into public.notifications (user_id, icon, title, msg)
    values (v_a.user_id, 'fa-handshake', 'Welcome to the affiliate programme',
            'Your seller application was approved. Open the seller dashboard to get your code and start earning commission.');
  else
    insert into public.notifications (user_id, icon, title, msg)
    values (v_a.user_id, 'fa-circle-info', 'Seller application update',
            left('Your seller application was not approved this time.' || coalesce(' ' || nullif(btrim(p_note), ''), ''), 1000));
  end if;
  update public.seller_applications
     set status = case when p_approve then 'approved' else 'rejected' end, admin_note = nullif(left(btrim(coalesce(p_note, '')), 1000), ''),
         reviewed_by = (select auth.uid()), reviewed_at = now()
   where id = p_id;
  perform public.audit('seller_application_decided', 'seller_application', p_id::text, jsonb_build_object('approved', p_approve, 'commission', p_commission));
end $$;

create or replace function public.admin_seller_risk()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select public.has_perm('sellers.view') or public.has_perm('sellers.manage')) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((
    with d as (select b.seller_id, b.guest_email, b.guest_phone, b.total, b.payment_plan, (b.created_at at time zone 'Africa/Cairo')::date as day
                 from public.bookings b where b.seller_id is not null and b.user_id = b.seller_id and b.status = 'completed' and b.created_at > now() - interval '30 days'),
         per_mail as (select seller_id, max(c) as same_mail from (select seller_id, count(*) c from d group by seller_id, lower(guest_email)) x group by seller_id),
         per_phone as (select seller_id, max(c) as same_phone from (select seller_id, count(*) c from d group by seller_id, guest_phone) x group by seller_id),
         per_day as (select seller_id, max(c) as max_day from (select seller_id, count(*) c from d group by seller_id, day) x group by seller_id),
         agg as (select seller_id, count(*) n, coalesce(sum(total), 0) amount, count(*) filter (where payment_plan = 'deposit') deposits from d group by seller_id)
    select jsonb_agg(jsonb_build_object(
        'sellerId', p.id, 'seller', coalesce(p.display_name, p.email), 'verified', p.seller_verified, 'flagged', p.seller_flagged, 'depositOk', p.seller_deposit_ok,
        'depositMaxRemaining', p.seller_deposit_max_remaining, 'dailyLimit', p.seller_daily_limit,
        'bookings30d', coalesce(a.n, 0), 'amount30d', coalesce(a.amount, 0), 'deposits30d', coalesce(a.deposits, 0),
        'sameEmailMax', coalesce(m.same_mail, 0), 'samePhoneMax', coalesce(ph.same_phone, 0), 'maxPerDay', coalesce(dy.max_day, 0),
        'openReports', (select count(*) from public.seller_reports r where r.seller_id = p.id and r.status = 'open'),
        'signals', to_jsonb(array_remove(array[
            case when coalesce(m.same_mail, 0) >= 3 then 'repeat_email' end,
            case when coalesce(ph.same_phone, 0) >= 3 then 'repeat_phone' end,
            case when coalesce(dy.max_day, 0) >= 10 then 'many_per_day' end,
            case when coalesce(a.deposits, 0) >= 5 then 'many_deposits' end,
            case when exists (select 1 from public.seller_reports r where r.seller_id = p.id and r.status = 'open') then 'open_report' end,
            case when p.seller_flagged then 'flagged' end], null))) order by p.created_at desc)
      from public.profiles p left join agg a on a.seller_id = p.id left join per_mail m on m.seller_id = p.id left join per_phone ph on ph.seller_id = p.id left join per_day dy on dy.seller_id = p.id
     where p.is_seller), '[]'::jsonb);
end $$;

create or replace function public.admin_list_seller_reports(p_status text default 'open')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select public.has_perm('sellers.view') or public.has_perm('sellers.manage')) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'bookingId', r.booking_id, 'sellerId', r.seller_id, 'seller', coalesce(p.display_name, p.email), 'contact', r.contact,
           'reason', r.reason, 'status', r.status, 'createdAt', r.created_at, 'held', b.seller_held_amount, 'total', b.total, 'paidOnline', b.amount_due_now) order by r.created_at desc)
    from public.seller_reports r join public.profiles p on p.id = r.seller_id join public.bookings b on b.id = r.booking_id
    where p_status is null or p_status = '' or r.status = p_status), '[]'::jsonb);
end $$;

create or replace function public.admin_resolve_seller_report(p_id bigint, p_upheld boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.seller_reports;
begin
  if not (select public.has_perm('sellers.manage')) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into r from public.seller_reports where id = p_id and status = 'open' for update;
  if not found then raise exception 'Report not found' using errcode = 'P0002'; end if;
  update public.seller_reports set status = case when p_upheld then 'upheld' else 'dismissed' end, resolved_at = now() where id = p_id;
  if p_upheld then
    update public.profiles set seller_flagged = true where id = r.seller_id;
  else
    update public.bookings set seller_amount = seller_amount + seller_held_amount, seller_held_amount = 0
     where id = r.booking_id and not exists (select 1 from public.seller_reports x where x.booking_id = r.booking_id and x.status = 'open' and x.id <> p_id);
  end if;
  perform public.audit('seller_report_resolved', 'booking', r.booking_id, jsonb_build_object('upheld', p_upheld));
end $$;

create or replace function public.admin_set_seller_controls(p_user uuid, p_verified boolean default null, p_deposit_ok boolean default null,
                                                            p_deposit_max numeric default null, p_daily_limit numeric default null, p_flagged boolean default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.has_perm('sellers.manage')) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.profiles set
      seller_verified = coalesce(p_verified, seller_verified), seller_deposit_ok = coalesce(p_deposit_ok, seller_deposit_ok),
      seller_deposit_max_remaining = coalesce(p_deposit_max, seller_deposit_max_remaining), seller_daily_limit = coalesce(p_daily_limit, seller_daily_limit),
      seller_flagged = coalesce(p_flagged, seller_flagged)
    where id = p_user and is_seller;
  if not found then raise exception 'Seller not found' using errcode = 'P0002'; end if;
  perform public.audit('seller_controls', 'profile', p_user::text, jsonb_build_object('verified', p_verified, 'deposit_ok', p_deposit_ok, 'deposit_max', p_deposit_max, 'daily_limit', p_daily_limit, 'flagged', p_flagged));
end $$;
