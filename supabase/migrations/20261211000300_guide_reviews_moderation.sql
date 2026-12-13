-- Guide reviews: moderation. Safe to re-run.
--  * text filter (profanity in Arabic/English, links, phone numbers, e-mails) -> the review is REJECTED with 'ds_inappropriate'
--  * EVERY review is saved as 'pending' and is only shown after a super admin approves it
--  * at most 10 new reviews per user per day
--  * super admin can list (all statuses), approve / hide, and delete
alter table public.guide_reviews drop constraint if exists guide_reviews_status_check;
alter table public.guide_reviews add constraint guide_reviews_status_check check (status in ('published','pending','hidden'));

create or replace function public._ds_bad_text(p text)
returns boolean language plpgsql immutable set search_path = '' as $$
declare
  s text := lower(coalesce(p, ''));
  a text; l text;
  w text;
  ar_words text[] := array['كس','كسم','كسمك','كسك','كسها','زب','زبي','زبر','شرموط','شرموطة','شرموطه','عرص','عرصة','متناك','متناكة','منيك','منيوك','خول','قحبة','قحبه','نيك','انيك','نيكني','طيز','طيزي','ابن الكلب','ابن المتناكة','ابن المتناكه','ابن الوسخة','ابن الشرموطة','يلعن','تناك','احا','أحا','لبوة','لبوه','معرص','ديوث','عاهرة','عاهره','بنت الكلب','غبي'];
  lat_sub text[] := array['fuck','shit','bitch','cunt','nigg','whore','slut','faggot','asshole','pussy','bastard','dickhead','motherf','cocksuck','wanker','retard','fck'];
  lat_word text[] := array['dick','cock','ass','fag','porn','rape','nazi'];
begin
  -- links, e-mails, phone numbers
  if s ~ '(https?://|www\.|[a-z0-9-]+\.(com|net|org|info|ru|io|me|eg|xyz|ly|co)\b)' then return true; end if;
  if s ~ '[a-z0-9._-]+@[a-z0-9.-]+' then return true; end if;
  if regexp_replace(translate(s, '٠١٢٣٤٥٦٧٨٩', '0123456789'), '[^0-9]', '', 'g') ~ '[0-9]{8,}' then return true; end if;
  -- Latin: undo common obfuscation (f*ck, sh1t, b!tch, fuuuck)
  l := translate(s, '@$013457!8', 'asoieastib');
  l := regexp_replace(l, '[^a-z ]', '', 'g');
  l := regexp_replace(l, '(.)\1+', '\1', 'g');
  foreach w in array lat_sub loop
    if position(regexp_replace(w, '(.)\1+', '\1', 'g') in replace(l, ' ', '')) > 0 then return true; end if;
  end loop;
  foreach w in array lat_word loop
    if l ~ ('(^| )' || regexp_replace(w, '(.)\1+', '\1', 'g') || '( |$)') then return true; end if;
  end loop;
  -- Arabic: strip diacritics/tatweel, unify letter forms, collapse repeats, match whole words (optionally with a one-letter prefix)
  a := regexp_replace(s, '[ؐ-ًؚ-ٰٟـ]', '', 'g');
  a := translate(a, 'أإآىةؤئ', 'اااهوي');
  a := regexp_replace(a, '[^؀-ۿ ]', ' ', 'g');
  a := regexp_replace(a, '(.)\1{1,}', '\1', 'g');
  a := regexp_replace(a, '\s+', ' ', 'g');
  foreach w in array ar_words loop
    w := regexp_replace(translate(w, 'أإآىةؤئ', 'اااهوي'), '(.)\1{1,}', '\1', 'g');
    if (' ' || a || ' ') ~ (' [وبفكل]?' || w || ' ') then return true; end if;
  end loop;
  return false;
end $$;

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
  v_status  text := 'pending';   -- every guide review waits for a super admin
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  select value ->> 'mode' into v_mode from public.site_settings where id = 1;
  if coalesce(v_mode, 'full') <> 'guide' then raise exception 'Guide reviews are only open in guide mode' using errcode = 'P0001'; end if;
  if v_kind not in ('platform','excursion','hotel','transfer','restaurant','nightlife','package') then raise exception 'Bad kind' using errcode = '22023'; end if;
  if v_kind = 'platform' then v_item := null; v_name := null; elsif v_item is null then raise exception 'Item required' using errcode = '22023'; end if;
  v_rating := public._req_int(p->>'rating', 1, 5, 'rating');
  if char_length(v_comment) < 10 or char_length(v_comment) > 1000 then raise exception 'Review must be 10 to 1000 characters' using errcode = '22023'; end if;
  if public._ds_bad_text(v_comment) then raise exception 'ds_inappropriate' using errcode = '22023'; end if;
  if (select count(*) from public.guide_reviews where user_id = v_uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'ds_too_many' using errcode = 'P0001'; end if;
  if v_nat !~ '^[A-Z]{2}$' then v_nat := null; end if;
  if jsonb_typeof(p->'images') = 'array' then
    if jsonb_array_length(p->'images') > 4 then raise exception 'Too many photos' using errcode = '22023'; end if;
    v_prefix := '/storage/v1/object/public/review-media/' || v_uid::text || '/';
    for v_img in select jsonb_array_elements_text(p->'images') loop
      if v_img ~ '^https://[^/ ]+' and position(v_prefix in v_img) > 0 and char_length(v_img) <= 600 then v_images := v_images || to_jsonb(v_img); end if;
    end loop;
  end if;
  select * into v_prof from public.profiles where id = v_uid;
  insert into public.guide_reviews (user_id, item_kind, item_id, item_name, rating, name, nationality, comment, photo_url, images, status)
  values (v_uid, v_kind, v_item, v_name, v_rating,
          left(coalesce(nullif(btrim(v_prof.display_name), ''), 'Guest'), 120), v_nat, v_comment,
          case when coalesce(v_prof.avatar_url, '') ~ '^https://' then left(v_prof.avatar_url, 2048) end, v_images, v_status)
  returning * into v_row;
  return jsonb_build_object('success', true, 'id', v_row.id, 'pending', v_status = 'pending');
exception when unique_violation then
  raise exception 'Already reviewed' using errcode = '23505';
end $$;
revoke all on function public.submit_guide_review(jsonb) from public, anon;
grant execute on function public.submit_guide_review(jsonb) to authenticated;

create or replace function public.admin_set_guide_review_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('published','pending','hidden') then raise exception 'bad status' using errcode = '22023'; end if;
  update public.guide_reviews set status = p_status where id = p_id;
end $$;
revoke all on function public.admin_set_guide_review_status(uuid, text) from public, anon;
grant execute on function public.admin_set_guide_review_status(uuid, text) to authenticated;

create or replace function public.admin_delete_guide_review(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.guide_reviews where id = p_id;
end $$;
revoke all on function public.admin_delete_guide_review(uuid) from public, anon;
grant execute on function public.admin_delete_guide_review(uuid) to authenticated;

create or replace function public.admin_list_guide_reviews()
returns setof public.guide_reviews language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select * from public.guide_reviews order by (status = 'pending') desc, created_at desc limit 500;
end $$;
revoke all on function public.admin_list_guide_reviews() from public, anon;
grant execute on function public.admin_list_guide_reviews() to authenticated;
drop policy if exists guide_reviews_own on public.guide_reviews;
create policy guide_reviews_own on public.guide_reviews for select to authenticated using (user_id = (select auth.uid()));   -- a user sees (and counts) their own reviews, also while pending
notify pgrst, 'reload schema';
