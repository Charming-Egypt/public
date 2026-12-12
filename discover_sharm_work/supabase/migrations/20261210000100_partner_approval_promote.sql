-- =====================================================================
-- Fix: a partner whose application was APPROVED kept seeing the "Join request" page forever.
-- Cause: a partner's role is DERIVED (profiles is a view: role = 'owner' only when partner_accounts.approved = true).
-- Approval looked the account up by a CONFIRMED e-mail and went through the view, so a mismatch (or a missing
-- partner_accounts row) left the account unapproved. Now everything writes partner_accounts directly, by user_id.
--   1) admin_set_application_status: promote by user_id first (e-mail as fallback), mark partner_accounts.approved
--   2) claim_approved_application(): the applicant's console calls it, so an already-approved account fixes itself
--   3) one-off repair for every approved application whose account is still a normal user
-- Safe to run more than once.
-- =====================================================================
create or replace function public.promote_partner(p_user uuid, p_type text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.partner_accounts (user_id, business_name, approved, owner_kinds)
  select a.id, left(coalesce(nullif(a.display_name, ''), split_part(coalesce(a.email, 'partner'), '@', 1), 'partner'), 200), true, public.partner_type_kinds(p_type)
    from public.accounts a where a.id = p_user and a.account_type = 'partner'
  on conflict (user_id) do update set approved = true, owner_kinds = excluded.owner_kinds;
end $$;
revoke all on function public.promote_partner(uuid, text) from public, anon, authenticated;

create or replace function public.admin_set_application_status(p_id uuid, p_status public.application_status, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_app    public.partner_applications;
  v_target uuid;
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.partner_applications
     set status = p_status, admin_note = left(p_note, 1000), reviewed_by = (select auth.uid()), reviewed_at = now()
   where id = p_id returning * into v_app;
  if not found then raise exception 'Application not found' using errcode = 'P0002'; end if;
  if p_status = 'approved' then
    v_target := v_app.user_id;
    if v_target is null then
      select u.id into v_target from auth.users u where lower(u.email) = lower(v_app.email) limit 1;
    end if;
    if v_target is not null then perform public.promote_partner(v_target, v_app.partner_type); end if;
  end if;
  perform public.audit('application_' || p_status::text, 'partner_application', p_id::text, '{}'::jsonb);
end $$;

create or replace function public.claim_approved_application()
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_type text;
begin
  if v_uid is null then return false; end if;
  if exists (select 1 from public.partner_accounts where user_id = v_uid and approved) then return false; end if;
  select a.partner_type into v_type from public.partner_applications a
   where a.status = 'approved' and (a.user_id = v_uid or lower(a.email) = (select lower(x.email) from public.accounts x where x.id = v_uid))
   order by a.reviewed_at desc nulls last limit 1;
  if v_type is null then return false; end if;
  perform public.promote_partner(v_uid, v_type);
  return true;
end $$;
revoke all on function public.claim_approved_application() from public, anon;
grant execute on function public.claim_approved_application() to authenticated;

-- repair every account that is stuck right now
do $$
declare r record;
begin
  for r in select distinct on (user_id) user_id, partner_type from public.partner_applications
            where status = 'approved' and user_id is not null order by user_id, reviewed_at desc nulls last loop
    perform public.promote_partner(r.user_id, r.partner_type);
  end loop;
end $$;
