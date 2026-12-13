-- Guide-only mode: general reviews without a booking voucher — about the platform itself (item_id null) or any listed item
-- (excursion / hotel / transfer / restaurant / nightlife / package). Separate from `reviews`, which stays voucher-only.
-- Safe to re-run.
create table if not exists public.guide_reviews (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  item_kind   text not null default 'platform' check (item_kind in ('platform','excursion','hotel','transfer','restaurant','nightlife','package')),
  item_id     text check (item_id is null or char_length(item_id) <= 100),
  item_name   text check (item_name is null or char_length(item_name) <= 200),
  rating      smallint not null check (rating between 1 and 5),
  name        text check (name is null or char_length(name) <= 120),
  nationality text check (nationality is null or nationality ~ '^[A-Z]{2}$'),
  comment     text not null check (char_length(comment) between 10 and 1000),
  photo_url   text check (photo_url is null or char_length(photo_url) <= 2048),
  images      jsonb not null default '[]'::jsonb check (pg_column_size(images) <= 20000),
  status      text not null default 'published' check (status in ('published','hidden')),
  created_at  timestamptz not null default now()
);
create unique index if not exists guide_reviews_one_per_item on public.guide_reviews (user_id, item_kind, coalesce(item_id, ''));
create index if not exists guide_reviews_item on public.guide_reviews (item_id, created_at desc) where status = 'published';
create index if not exists guide_reviews_new on public.guide_reviews (created_at desc) where status = 'published';

alter table public.guide_reviews enable row level security;
drop policy if exists guide_reviews_select on public.guide_reviews;
create policy guide_reviews_select on public.guide_reviews for select to anon, authenticated using (status = 'published');
revoke all on public.guide_reviews from anon, authenticated;
grant select on public.guide_reviews to anon, authenticated;          -- writes only through submit_guide_review()

create or replace function public.submit_guide_review(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid     uuid := (select auth.uid());
  v_mode    text;
  v_kind    text := lower(btrim(coalesce(p->>'itemKind', 'platform')));
  v_item    text := nullif(btrim(coalesce(p->>'itemId', '')), '');
  v_name    text := nullif(left(btrim(coalesce(p->>'itemName', '')), 200), '');
  v_rating  integer;
  v_comment text := btrim(coalesce(p->>'comment', ''));
  v_nat     text := upper(btrim(coalesce(p->>'nationality', '')));
  v_images  jsonb := '[]'::jsonb;
  v_img     text;
  v_prefix  text;
  v_prof    public.profiles;
  v_row     public.guide_reviews;
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  select value ->> 'mode' into v_mode from public.site_settings where id = 1;
  if coalesce(v_mode, 'full') <> 'guide' then raise exception 'Guide reviews are only open in guide mode' using errcode = 'P0001'; end if;
  if v_kind not in ('platform','excursion','hotel','transfer','restaurant','nightlife','package') then raise exception 'Bad kind' using errcode = '22023'; end if;
  if v_kind = 'platform' then v_item := null; v_name := null; elsif v_item is null then raise exception 'Item required' using errcode = '22023'; end if;
  v_rating := public._req_int(p->>'rating', 1, 5, 'rating');
  if char_length(v_comment) < 10 or char_length(v_comment) > 1000 then raise exception 'Review must be 10 to 1000 characters' using errcode = '22023'; end if;
  if v_nat !~ '^[A-Z]{2}$' then v_nat := null; end if;
  if jsonb_typeof(p->'images') = 'array' then
    if jsonb_array_length(p->'images') > 4 then raise exception 'Too many photos' using errcode = '22023'; end if;
    v_prefix := '/storage/v1/object/public/review-media/' || v_uid::text || '/';
    for v_img in select jsonb_array_elements_text(p->'images') loop
      if v_img ~ '^https://[^/ ]+' and position(v_prefix in v_img) > 0 and char_length(v_img) <= 600 then v_images := v_images || to_jsonb(v_img); end if;
    end loop;
  end if;
  select * into v_prof from public.profiles where id = v_uid;
  insert into public.guide_reviews (user_id, item_kind, item_id, item_name, rating, name, nationality, comment, photo_url, images)
  values (v_uid, v_kind, v_item, v_name, v_rating,
          left(coalesce(nullif(btrim(v_prof.display_name), ''), 'Guest'), 120), v_nat, v_comment,
          case when coalesce(v_prof.avatar_url, '') ~ '^https://' then left(v_prof.avatar_url, 2048) end, v_images)
  returning * into v_row;
  return jsonb_build_object('success', true, 'id', v_row.id);
exception when unique_violation then
  raise exception 'Already reviewed' using errcode = '23505';
end $$;
revoke all on function public.submit_guide_review(jsonb) from public, anon;
grant execute on function public.submit_guide_review(jsonb) to authenticated;

-- moderation (super admin): hide / show a guide review
create or replace function public.admin_set_guide_review_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('published','hidden') then raise exception 'bad status' using errcode = '22023'; end if;
  update public.guide_reviews set status = p_status where id = p_id;
end $$;
revoke all on function public.admin_set_guide_review_status(uuid, text) from public, anon;
grant execute on function public.admin_set_guide_review_status(uuid, text) to authenticated;
notify pgrst, 'reload schema';
