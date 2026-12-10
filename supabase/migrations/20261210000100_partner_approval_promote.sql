-- =====================================================================
-- Fix: a partner whose application was APPROVED kept seeing the "Join request" page forever.
-- Cause: approval only promoted the account when the application's e-mail matched a CONFIRMED auth user; the
-- in-console applicant is tied to the application by user_id, so any mismatch left role = 'user'.
--   1) admin_set_application_status: promote by user_id first (e-mail as fallback), mark partner_accounts.approved
--   2) claim_approved_application(): the applicant's console calls it, so an already-approved account fixes itself
--   3) one-off repair for every approved application whose account is still a normal user
-- Safe to run more than once.
-- =====================================================================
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
      select u.id into v_target from auth.users u
       where lower(u.email) = lower(v_app.email) and u.email_confirmed_at is not null limit 1;
    end if;
    if v_target is not null then
      update public.profiles set role = 'owner', owner_kinds = public.partner_type_kinds(v_app.partner_type)
       where id = v_target and role = 'user';
      update public.partner_accounts set approved = true where user_id = v_target;
    end if;
  end if;
  perform public.audit('application_' || p_status::text, 'partner_application', p_id::text, '{}'::jsonb);
end $$;

create or replace function public.claim_approved_application()
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_type text;
  v_n int;
begin
  if v_uid is null then return false; end if;
  select a.partner_type into v_type from public.partner_applications a
   where a.status = 'approved' and (a.user_id = v_uid or lower(a.email) = (select lower(p.email) from public.profiles p where p.id = v_uid))
   order by a.reviewed_at desc nulls last limit 1;
  if v_type is null then return false; end if;
  update public.profiles set role = 'owner', owner_kinds = public.partner_type_kinds(v_type)
   where id = v_uid and role = 'user' and is_active;
  get diagnostics v_n = row_count;
  if v_n > 0 then update public.partner_accounts set approved = true where user_id = v_uid; end if;
  return v_n > 0;
end $$;
revoke all on function public.claim_approved_application() from public, anon;
grant execute on function public.claim_approved_application() to authenticated;

-- repair the accounts that are stuck right now
update public.profiles p set role = 'owner', owner_kinds = public.partner_type_kinds(a.partner_type)
  from (select distinct on (user_id) user_id, partner_type from public.partner_applications
         where status = 'approved' and user_id is not null order by user_id, reviewed_at desc nulls last) a
 where p.id = a.user_id and p.role = 'user' and p.is_active;
update public.partner_accounts pa set approved = true
 where exists (select 1 from public.profiles p where p.id = pa.user_id and p.role = 'owner');
