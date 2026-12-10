-- =====================================================================
-- Partners create their account and apply from INSIDE the owner console (owner.discover-sharm.com).
-- The public "Become a Partner" page only informs and links there.
--   submit_owner_application(p)  : a signed-in normal account applies for one owner type (documents enforced here, not only in the browser)
--   my_owner_application(p_kind) : the applicant's latest application status (no documents)
-- Approval is unchanged: admin_decide_application() turns the account into an owner of that type.
-- Run after 20261202000100_restaurant_stats.sql.
-- =====================================================================
create or replace function public.owner_kind_type(k text)
returns text language sql immutable set search_path = '' as $$
  select case k when 'hotel' then 'Hotel' when 'excursion' then 'Trip Supplier' when 'transfer' then 'Transfer' when 'restaurant' then 'Restaurant' end
$$;

create or replace function public.submit_owner_application(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid  uuid := (select auth.uid());
  v_prof public.profiles;
  v_type text := public.owner_kind_type(p->>'kind');
  v_docs jsonb := case when jsonb_typeof(p->'documents') = 'array' then p->'documents' else '[]'::jsonb end;
  v_row  public.partner_applications;
  v_free boolean;
begin
  if v_uid is null then raise exception 'Login required' using errcode = '28000'; end if;
  if v_type is null then raise exception 'Unsupported account type' using errcode = '22023'; end if;
  select * into v_prof from public.profiles where id = v_uid;
  if not found or not v_prof.is_active then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_prof.role <> 'user' then raise exception 'This account is already a partner account' using errcode = '22023'; end if;
  if exists (select 1 from public.partner_applications where user_id = v_uid and status in ('pending', 'contacted')) then
    raise exception 'You already have an application under review' using errcode = '23505';
  end if;
  if exists (select 1 from public.partner_applications where user_id = v_uid and status = 'rejected' and reviewed_at > now() - interval '3 days') then
    raise exception 'Please wait a few days before applying again' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p->>'businessName', ''))) < 1 or char_length(btrim(coalesce(p->>'contactName', ''))) < 1
     or char_length(btrim(coalesce(p->>'phone', ''))) < 3 then
    raise exception 'Business name, contact person and phone are required' using errcode = '22023';
  end if;

  v_free := (v_type = 'Restaurant');   -- restaurants & cafés join free: no documents, no contract
  if not v_free and exists (
    select 1 from unnest(array['commercialRegistration','taxCard','ownerId','license','signedContract']) k
    where not exists (select 1 from jsonb_array_elements(v_docs) d where d->>'name' like k || '\_%' and length(coalesce(d->>'data', '')) > 100)) then
    raise exception 'All documents are required: commercial registration, tax card, owner ID, license and the signed agreement' using errcode = '22023';
  end if;

  insert into public.partner_applications (user_id, partner_type, business_name, contact_name, phone, email, message, documents)
  values (v_uid, v_type, left(btrim(p->>'businessName'), 200), left(btrim(p->>'contactName'), 120), left(btrim(p->>'phone'), 30),
          v_prof.email, nullif(left(btrim(coalesce(p->>'message', '')), 4000), ''), case when v_free then '[]'::jsonb else v_docs end)
  returning * into v_row;
  perform public.audit('owner_application', 'partner_application', v_row.id::text, jsonb_build_object('type', v_type));
  return jsonb_build_object('id', v_row.id, 'status', v_row.status, 'createdAt', v_row.created_at);
end $$;
revoke all on function public.submit_owner_application(jsonb) from public, anon;
grant execute on function public.submit_owner_application(jsonb) to authenticated;

create or replace function public.my_owner_application(p_kind text default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('id', a.id, 'status', a.status, 'type', a.partner_type, 'businessName', a.business_name,
                                              'note', a.admin_note, 'createdAt', a.created_at)
                     from public.partner_applications a
                    where a.user_id = (select auth.uid()) and (p_kind is null or a.partner_type = public.owner_kind_type(p_kind))
                    order by a.created_at desc limit 1), 'null'::jsonb)
$$;
revoke all on function public.my_owner_application(text) from public, anon;
grant execute on function public.my_owner_application(text) to authenticated;
