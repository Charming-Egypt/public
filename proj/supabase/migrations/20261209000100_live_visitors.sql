-- =====================================================================
-- Live visitors (super admin): one row per visit session of the public sites (www + app).
-- Privacy: no IP address, no cookie, no user id — only the country (from the CDN header), site, page, language, device class and referrer host.
-- Written by the `track-visit` edge function (service role); read by the super admin only.
-- =====================================================================
create table if not exists public.site_visitors (
  sid        uuid primary key,
  site       text not null check (site in ('www', 'app')),
  country    text,                       -- ISO 3166-1 alpha-2, null/'XX' = unknown
  path       text,
  lang       text,
  device     text check (device in ('mobile', 'tablet', 'desktop')),
  referrer   text,                       -- host only
  first_seen timestamptz not null default now(),
  last_seen  timestamptz not null default now(),
  hits       int not null default 1
);
create index if not exists site_visitors_last_seen_idx on public.site_visitors (last_seen desc);
create index if not exists site_visitors_first_seen_idx on public.site_visitors (first_seen desc);
alter table public.site_visitors enable row level security;
drop policy if exists site_visitors_admin_read on public.site_visitors;
create policy site_visitors_admin_read on public.site_visitors for select to authenticated using ((select public.is_super_admin()));
revoke all on public.site_visitors from anon, authenticated; grant select on public.site_visitors to authenticated;

-- called only by the edge function (service role)
create or replace function public.track_visit(p_sid uuid, p_site text, p_country text, p_path text, p_lang text, p_device text, p_ref text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.site_visitors (sid, site, country, path, lang, device, referrer)
  values (p_sid, p_site, nullif(upper(left(coalesce(p_country, ''), 2)), ''), left(p_path, 200), left(p_lang, 8), p_device, left(p_ref, 120))
  on conflict (sid) do update set last_seen = now(), path = excluded.path, hits = public.site_visitors.hits + 1,
    country = coalesce(public.site_visitors.country, excluded.country);
  -- keep the table small: sessions older than 90 days are dropped (cheap, runs on ~1% of calls)
  if random() < 0.01 then delete from public.site_visitors where last_seen < now() - interval '90 days'; end if;
end $$;
revoke all on function public.track_visit(uuid, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.track_visit(uuid, text, text, text, text, text, text) to service_role;

-- everything the Visitors page needs in one call
create or replace function public.admin_live_visitors() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_on interval := interval '90 seconds'; v_today timestamptz := date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo';
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'now', now(),
    'online',  (select count(*) from public.site_visitors where last_seen > now() - v_on),
    'today',   (select count(*) from public.site_visitors where first_seen >= v_today),
    'h24',     (select count(*) from public.site_visitors where first_seen >= now() - interval '24 hours'),
    'd7',      (select count(*) from public.site_visitors where first_seen >= now() - interval '7 days'),
    'peakToday', (select coalesce(max(n), 0) from (select count(*) n from public.site_visitors where last_seen >= v_today group by date_trunc('hour', last_seen)) q),
    'onlineByCountry', coalesce((select jsonb_object_agg(coalesce(country, 'XX'), n) from (select country, count(*) n from public.site_visitors where last_seen > now() - v_on group by 1) q), '{}'::jsonb),
    'countries24', coalesce((select jsonb_agg(jsonb_build_object('c', coalesce(country, 'XX'), 'n', n) order by n desc) from (select country, count(*) n from public.site_visitors where first_seen >= now() - interval '24 hours' group by 1 order by 2 desc limit 15) q), '[]'::jsonb),
    'bySite',   coalesce((select jsonb_object_agg(site, n) from (select site, count(*) n from public.site_visitors where last_seen > now() - v_on group by 1) q), '{}'::jsonb),
    'byDevice', coalesce((select jsonb_object_agg(coalesce(device, 'desktop'), n) from (select device, count(*) n from public.site_visitors where last_seen > now() - v_on group by 1) q), '{}'::jsonb),
    'byLang',   coalesce((select jsonb_object_agg(coalesce(lang, '?'), n) from (select lang, count(*) n from public.site_visitors where last_seen > now() - v_on group by 1) q), '{}'::jsonb),
    'pages',    coalesce((select jsonb_agg(jsonb_build_object('p', path, 'n', n) order by n desc) from (select path, count(*) n from public.site_visitors where last_seen > now() - v_on group by 1 order by 2 desc limit 8) q), '[]'::jsonb),
    'referrers',coalesce((select jsonb_agg(jsonb_build_object('r', r, 'n', n) order by n desc) from (select coalesce(nullif(referrer, ''), 'direct') r, count(*) n from public.site_visitors where first_seen >= now() - interval '24 hours' group by 1 order by 2 desc limit 8) q), '[]'::jsonb),
    'hourly',   coalesce((select jsonb_agg(jsonb_build_object('t', h, 'n', n) order by h) from (
                   select g.h, (select count(*) from public.site_visitors s where s.first_seen >= g.h and s.first_seen < g.h + interval '1 hour') n
                   from generate_series(date_trunc('hour', now()) - interval '23 hours', date_trunc('hour', now()), interval '1 hour') g(h)) q), '[]'::jsonb),
    'recent',   coalesce((select jsonb_agg(r order by (r->>'last_seen') desc) from (
                   select jsonb_build_object('country', country, 'site', site, 'path', path, 'device', device, 'lang', lang, 'last_seen', last_seen, 'first_seen', first_seen, 'hits', hits, 'online', last_seen > now() - v_on) r
                   from public.site_visitors order by last_seen desc limit 25) q), '[]'::jsonb));
end $$;
revoke all on function public.admin_live_visitors() from public, anon;
grant execute on function public.admin_live_visitors() to authenticated;

-- push changes to the open Visitors page (it still polls every few seconds as a fallback)
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'site_visitors') then
    alter publication supabase_realtime add table public.site_visitors;
  end if;
end $$;
