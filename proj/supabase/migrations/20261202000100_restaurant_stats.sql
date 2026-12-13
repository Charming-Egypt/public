-- =====================================================================
-- Restaurant / café owner statistics: page views, QR scans, calls, directions (per restaurant per day).
-- Public pages call track_restaurant(); the owner reads only his own numbers through owner_restaurant_stats().
-- Run after 20261115000200_application_documents.sql (SQL editor, or `supabase db push`).
-- =====================================================================
create table if not exists public.restaurant_stats (
  property_id text    not null references public.properties (id) on delete cascade,
  day         date    not null default (timezone('Africa/Cairo', now()))::date,
  views       integer not null default 0,
  scans       integer not null default 0,
  calls       integer not null default 0,
  directions  integer not null default 0,
  primary key (property_id, day)
);
alter table public.restaurant_stats enable row level security;     -- no policies and no grants: only the two functions below touch it
revoke all on public.restaurant_stats from anon, authenticated;

create or replace function public.track_restaurant(p_id text, p_event text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_event is null or p_event not in ('view', 'scan', 'call', 'directions') then return; end if;
  if not exists (select 1 from public.properties p where p.id = p_id and p.kind = 'restaurant' and p.status = 'published') then return; end if;
  insert into public.restaurant_stats as s (property_id, day, views, scans, calls, directions)
  values (p_id, (timezone('Africa/Cairo', now()))::date,
          (p_event in ('view', 'scan'))::int, (p_event = 'scan')::int, (p_event = 'call')::int, (p_event = 'directions')::int)
  on conflict (property_id, day) do update
     set views      = s.views      + excluded.views,
         scans      = s.scans      + excluded.scans,
         calls      = s.calls      + excluded.calls,
         directions = s.directions + excluded.directions;
end $$;
revoke all on function public.track_restaurant(text, text) from public;
grant execute on function public.track_restaurant(text, text) to anon, authenticated;

create or replace function public.owner_restaurant_stats(p_days integer default 30)
returns jsonb language sql stable security definer set search_path = '' as $$
  with win as (select (timezone('Africa/Cairo', now()))::date - (greatest(1, least(coalesce(p_days, 30), 365)) - 1) as since),
  mine as (select p.id, p.data -> 'name' as name from public.properties p
            where p.owner_id = (select auth.uid()) and p.kind = 'restaurant' and p.status <> 'archived'),
  agg as (select s.property_id, sum(s.views) v, sum(s.scans) sc, sum(s.calls) c, sum(s.directions) d
            from public.restaurant_stats s join mine m on m.id = s.property_id, win
           where s.day >= win.since group by s.property_id),
  daily as (select s.day, sum(s.views) v, sum(s.scans) sc
              from public.restaurant_stats s join mine m on m.id = s.property_id, win
             where s.day >= win.since group by s.day)
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'views', coalesce(a.v, 0), 'scans', coalesce(a.sc, 0),
                                                           'calls', coalesce(a.c, 0), 'directions', coalesce(a.d, 0)))
                         from mine m left join agg a on a.property_id = m.id), '[]'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', d.day, 'views', d.v, 'scans', d.sc) order by d.day) from daily d), '[]'::jsonb));
$$;
revoke all on function public.owner_restaurant_stats(integer) from public, anon;
grant execute on function public.owner_restaurant_stats(integer) to authenticated;
