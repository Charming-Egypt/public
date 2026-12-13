-- Staff accounts (created by the super admin only) with per-account permissions, and the marketing workspace
-- (campaigns, social posts with an approval flow, ad spend, results attributed to campaigns through UTM links).

-- ===================== staff =====================
create table public.staff (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  role_key    text not null default 'custom' check (role_key ~ '^[a-z_]{2,40}$'),
  permissions text[] not null default '{}',
  is_active   boolean not null default true,
  note        text check (note is null or char_length(note) <= 500),
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.staff enable row level security;
create policy staff_admin_all on public.staff for all to authenticated using ((select public.is_super_admin())) with check ((select public.is_super_admin()));
create policy staff_self_read on public.staff for select to authenticated using (user_id = (select auth.uid()));

-- the permissions that exist (one place; the console shows the same list)
create or replace function public.staff_permission_catalog() returns text[] language sql immutable set search_path = '' as $$
  select array['marketing.view', 'marketing.campaigns', 'marketing.posts', 'marketing.approve', 'marketing.budget', 'marketing.links', 'marketing.results']
$$;

create or replace function public.has_perm(p text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select public.is_super_admin())
      or coalesce((select s.is_active and p = any (s.permissions)
                     from public.staff s join public.profiles pr on pr.id = s.user_id
                    where s.user_id = (select auth.uid()) and pr.is_active), false)
$$;
grant execute on function public.has_perm(text) to authenticated;

create or replace function public.staff_me() returns jsonb language sql stable security definer set search_path = '' as $$
  select case
    when (select public.is_super_admin()) then jsonb_build_object('role_key', 'super_admin', 'permissions', to_jsonb(public.staff_permission_catalog()), 'super', true)
    else (select jsonb_build_object('role_key', s.role_key, 'permissions', to_jsonb(s.permissions), 'super', false)
            from public.staff s join public.profiles pr on pr.id = s.user_id
           where s.user_id = (select auth.uid()) and s.is_active and pr.is_active) end
$$;
grant execute on function public.staff_me() to authenticated;

create or replace function public.admin_set_staff(p_user uuid, p_role_key text, p_permissions text[], p_active boolean default true, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_bad text[];
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = p_user and role <> 'super_admin') then raise exception 'User not found' using errcode = 'P0002'; end if;
  select array_agg(x) into v_bad from unnest(coalesce(p_permissions, '{}')) x where x <> all (public.staff_permission_catalog());
  if v_bad is not null then raise exception 'Unknown permission: %', v_bad[1] using errcode = '22023'; end if;
  insert into public.staff (user_id, role_key, permissions, is_active, note)
    values (p_user, coalesce(nullif(p_role_key, ''), 'custom'), (select coalesce(array_agg(distinct x), '{}') from unnest(coalesce(p_permissions, '{}')) x), coalesce(p_active, true), left(p_note, 500))
  on conflict (user_id) do update set role_key = excluded.role_key, permissions = excluded.permissions, is_active = excluded.is_active, note = excluded.note, updated_at = now();
  perform public.audit('staff_updated', 'profile', p_user::text, jsonb_build_object('role_key', p_role_key, 'permissions', p_permissions, 'active', p_active));
end $$;
grant execute on function public.admin_set_staff(uuid, text, text[], boolean, text) to authenticated;

create or replace function public.admin_remove_staff(p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.staff where user_id = p_user;
  perform public.audit('staff_removed', 'profile', p_user::text, '{}'::jsonb);
end $$;
grant execute on function public.admin_remove_staff(uuid) to authenticated;

create or replace function public.admin_list_staff() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('uid', s.user_id, 'name', p.display_name, 'email', p.email, 'phone', p.phone, 'role_key', s.role_key,
           'permissions', s.permissions, 'active', s.is_active and p.is_active, 'note', s.note, 'created_at', s.created_at) order by s.created_at desc)
      from public.staff s join public.profiles p on p.id = s.user_id), '[]'::jsonb);
end $$;
grant execute on function public.admin_list_staff() to authenticated;

-- ===================== marketing =====================
create table public.mk_campaigns (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 2 and 120),
  objective    text check (objective is null or char_length(objective) <= 500),
  platforms    text[] not null default '{}',
  budget       numeric(12,2) not null default 0 check (budget >= 0),
  start_date   date,
  end_date     date,
  status       text not null default 'draft' check (status in ('draft', 'active', 'paused', 'ended')),
  utm_campaign text not null unique check (utm_campaign ~ '^[a-z0-9_-]{2,60}$'),
  notes        text check (notes is null or char_length(notes) <= 2000),
  created_by   uuid default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create table public.mk_posts (
  id            uuid primary key default gen_random_uuid(),
  campaign_id   uuid references public.mk_campaigns (id) on delete set null,
  platform      text not null check (platform in ('facebook', 'instagram', 'tiktok', 'youtube', 'x', 'whatsapp', 'google', 'other')),
  title         text not null check (char_length(title) between 2 and 160),
  caption       text check (caption is null or char_length(caption) <= 4000),
  media_url     text check (media_url is null or char_length(media_url) <= 600),
  link_url      text check (link_url is null or char_length(link_url) <= 1000),
  scheduled_at  timestamptz,
  status        text not null default 'draft' check (status in ('draft', 'review', 'approved', 'published', 'rejected')),
  post_url      text check (post_url is null or char_length(post_url) <= 600),
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 500),
  metrics       jsonb not null default '{}'::jsonb check (pg_column_size(metrics) <= 4000),
  created_by    uuid default auth.uid(),
  approved_by   uuid,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create table public.mk_spend (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.mk_campaigns (id) on delete cascade,
  spend_date  date not null default current_date,
  platform    text not null default 'other' check (platform in ('facebook', 'instagram', 'tiktok', 'youtube', 'x', 'whatsapp', 'google', 'other')),
  amount      numeric(12,2) not null check (amount >= 0),
  impressions integer check (impressions is null or impressions >= 0),
  clicks      integer check (clicks is null or clicks >= 0),
  notes       text check (notes is null or char_length(notes) <= 300),
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);
create index mk_posts_sched_idx on public.mk_posts (scheduled_at);
create index mk_posts_campaign_idx on public.mk_posts (campaign_id);
create index mk_spend_campaign_idx on public.mk_spend (campaign_id, spend_date);

alter table public.mk_campaigns enable row level security;
alter table public.mk_posts enable row level security;
alter table public.mk_spend enable row level security;
-- campaigns: written with marketing.campaigns; READ only through mk_campaigns_list() (it hides the money from people without the budget permission)
create policy mk_c_write on public.mk_campaigns for all to authenticated using ((select public.has_perm('marketing.campaigns'))) with check ((select public.has_perm('marketing.campaigns')));
create policy mk_p_read on public.mk_posts for select to authenticated using ((select public.has_perm('marketing.view')));
create policy mk_p_insert on public.mk_posts for insert to authenticated with check ((select public.has_perm('marketing.posts')));
create policy mk_p_update on public.mk_posts for update to authenticated using ((select public.has_perm('marketing.posts')) or (select public.has_perm('marketing.approve')))
                                                      with check ((select public.has_perm('marketing.posts')) or (select public.has_perm('marketing.approve')));
create policy mk_p_delete on public.mk_posts for delete to authenticated using ((select public.has_perm('marketing.posts')));
create policy mk_s_all on public.mk_spend for all to authenticated using ((select public.has_perm('marketing.budget'))) with check ((select public.has_perm('marketing.budget')));
grant select, insert, update, delete on public.mk_campaigns, public.mk_posts, public.mk_spend to authenticated;

-- approval flow: only people with marketing.approve may approve / publish / reject; publishing needs an approved post
create or replace function public.mk_posts_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    if new.status not in ('draft', 'review') and not (select public.has_perm('marketing.approve')) then new.status := 'draft'; end if;
    return new;
  end if;
  if new.status is distinct from old.status then
    if new.status in ('approved', 'rejected', 'published') then
      if not (select public.has_perm('marketing.approve')) then raise exception 'Approval permission required' using errcode = '42501'; end if;
      if new.status = 'published' and old.status <> 'approved' then raise exception 'Post must be approved first' using errcode = 'P0001'; end if;
      if new.status = 'approved' then new.approved_by := (select auth.uid()); end if;
    end if;
  end if;
  -- people who can only write posts may not edit the content of an approved / published post
  if old.status in ('approved', 'published') and not (select public.has_perm('marketing.approve'))
     and (new.title, new.caption, new.media_url, new.link_url, new.platform, new.scheduled_at) is distinct from (old.title, old.caption, old.media_url, old.link_url, old.platform, old.scheduled_at) then
    raise exception 'Approved posts are locked' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger mk_posts_guard before insert or update on public.mk_posts for each row execute function public.mk_posts_guard();

create or replace function public.mk_touch() returns trigger language plpgsql set search_path = '' as $$ begin new.updated_at := now(); return new; end $$;
create trigger mk_campaigns_touch before update on public.mk_campaigns for each row execute function public.mk_touch();

-- campaigns + totals. Money columns only with the budget permission; booking results only with the results permission.
create or replace function public.mk_campaigns_list() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_budget boolean := (select public.has_perm('marketing.budget')); v_results boolean := (select public.has_perm('marketing.results'));
begin
  if not (select public.has_perm('marketing.view')) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(x order by (x->>'created_at') desc) from (
    select jsonb_build_object('id', c.id, 'name', c.name, 'objective', c.objective, 'platforms', c.platforms, 'start_date', c.start_date, 'end_date', c.end_date,
      'status', c.status, 'utm_campaign', c.utm_campaign, 'notes', c.notes, 'created_at', c.created_at,
      'posts', (select count(*) from public.mk_posts p where p.campaign_id = c.id),
      'budget', case when v_budget then c.budget end,
      'spent',  case when v_budget then (select coalesce(sum(s.amount), 0) from public.mk_spend s where s.campaign_id = c.id) end,
      'impressions', case when v_budget then (select coalesce(sum(s.impressions), 0) from public.mk_spend s where s.campaign_id = c.id) end,
      'clicks', case when v_budget then (select coalesce(sum(s.clicks), 0) from public.mk_spend s where s.campaign_id = c.id) end,
      'bookings', case when v_results then (select count(*) from public.bookings b where b.data->'utm'->>'c' = c.utm_campaign and b.status = 'completed') end,
      'revenue',  case when v_results then (select coalesce(sum(b.total), 0) from public.bookings b where b.data->'utm'->>'c' = c.utm_campaign and b.status = 'completed') end) as x
    from public.mk_campaigns c) t), '[]'::jsonb);
end $$;
grant execute on function public.mk_campaigns_list() to authenticated;

-- results by source / medium for a campaign (or everything tracked)
create or replace function public.mk_results(p_from date default null, p_to date default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select public.has_perm('marketing.results')) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'by_campaign', coalesce((select jsonb_agg(r order by (r->>'revenue')::numeric desc) from (
        select jsonb_build_object('campaign', coalesce(b.data->'utm'->>'c', '—'), 'bookings', count(*), 'revenue', coalesce(sum(b.total), 0)) r
          from public.bookings b where b.status = 'completed' and b.data->'utm'->>'c' is not null
           and (p_from is null or b.created_at::date >= p_from) and (p_to is null or b.created_at::date <= p_to) group by b.data->'utm'->>'c') t), '[]'::jsonb),
    'by_source', coalesce((select jsonb_agg(r order by (r->>'revenue')::numeric desc) from (
        select jsonb_build_object('source', coalesce(b.data->'utm'->>'s', '—'), 'bookings', count(*), 'revenue', coalesce(sum(b.total), 0)) r
          from public.bookings b where b.status = 'completed' and b.data->'utm'->>'c' is not null
           and (p_from is null or b.created_at::date >= p_from) and (p_to is null or b.created_at::date <= p_to) group by b.data->'utm'->>'s') t), '[]'::jsonb),
    'total', (select jsonb_build_object('bookings', count(*), 'revenue', coalesce(sum(b.total), 0)) from public.bookings b
               where b.status = 'completed' and b.data->'utm'->>'c' is not null and (p_from is null or b.created_at::date >= p_from) and (p_to is null or b.created_at::date <= p_to)));
end $$;
grant execute on function public.mk_results(date, date) to authenticated;
