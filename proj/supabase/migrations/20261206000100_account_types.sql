-- =====================================================================
-- Separate account types. One auth user = exactly ONE type, fixed at creation:
--   guest   : the public site / app
--   partner : hotel, travel office (excursions / packages), transfer, restaurant / café, nightclub (named after the property)
--   seller  : affiliate sellers
--   staff   : employees, created ONLY from an invitation issued by the super admin
--   admin   : the super admin
-- Each type has its own table; a guest can never become a partner / seller / staff and the reverse.
-- Run after 20261205000100_staff_catalog_sellers_customers.sql.
-- =====================================================================
do $$ begin create type public.account_type as enum ('guest', 'partner', 'seller', 'staff', 'admin'); exception when duplicate_object then null; end $$;
alter table public.profiles add column if not exists account_type public.account_type not null default 'guest';

-- existing accounts take the type they already behave as
update public.profiles p set account_type = case
    when p.role = 'super_admin' then 'admin'::public.account_type
    when p.role = 'owner' or exists (select 1 from public.partner_applications a where a.user_id = p.id) then 'partner'
    when p.is_seller or exists (select 1 from public.seller_applications a where a.user_id = p.id) then 'seller'
    when exists (select 1 from public.staff s where s.user_id = p.id) then 'staff'
    else 'guest' end;

-- NOT VALID: legacy rows that mix types are left as they are (see the query at the bottom), every new or changed row must comply
alter table public.profiles drop constraint if exists profiles_account_type_ok;
alter table public.profiles add constraint profiles_account_type_ok check (
      (role = 'super_admin') = (account_type = 'admin')
  and (role <> 'owner' or account_type = 'partner')
  and (not is_seller or account_type = 'seller')
  and (account_type not in ('guest', 'staff') or (role = 'user' and not is_seller))
) not valid;

-- the type never changes afterwards (only a database administrator can, e.g. to appoint the first super admin)
create or replace function public.profiles_lock_account_type() returns trigger language plpgsql set search_path = '' as $$
begin
  if session_user in ('postgres', 'supabase_admin') then return new; end if;
  raise exception 'The account type cannot be changed' using errcode = '42501';
end $$;
drop trigger if exists profiles_lock_type on public.profiles;
create trigger profiles_lock_type before update of account_type on public.profiles
  for each row when (old.account_type is distinct from new.account_type) execute function public.profiles_lock_account_type();

-- ===================== one table per type =====================
create table if not exists public.partner_accounts (
  user_id       uuid primary key references public.profiles (id) on delete cascade,
  business_name text not null check (char_length(business_name) between 1 and 200),
  created_at    timestamptz not null default now()
);
create table if not exists public.seller_accounts (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  full_name  text not null check (char_length(full_name) between 1 and 200),
  created_at timestamptz not null default now()
);
create table if not exists public.staff_invites (
  email       text primary key check (email = lower(email)),
  role_key    text not null default 'custom' check (role_key ~ '^[a-z_]{2,40}$'),
  permissions text[] not null default '{}',
  note        text check (note is null or char_length(note) <= 500),
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);
alter table public.partner_accounts enable row level security;
alter table public.seller_accounts  enable row level security;
alter table public.staff_invites    enable row level security;
revoke all on public.staff_invites from anon, authenticated;
drop policy if exists partner_accounts_self on public.partner_accounts;
create policy partner_accounts_self  on public.partner_accounts for select to authenticated using (user_id = (select auth.uid()) or (select public.is_super_admin()));
drop policy if exists seller_accounts_self on public.seller_accounts;
create policy seller_accounts_self   on public.seller_accounts  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_super_admin()));
drop policy if exists staff_invites_admin on public.staff_invites;
create policy staff_invites_admin    on public.staff_invites    for all to authenticated using ((select public.is_super_admin())) with check ((select public.is_super_admin()));

create or replace function public.profiles_type_row() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.account_type = 'partner' then
    insert into public.partner_accounts (user_id, business_name) values (new.id, left(coalesce(nullif(new.display_name, ''), split_part(coalesce(new.email, 'partner'), '@', 1), 'partner'), 200)) on conflict do nothing;
  elsif new.account_type = 'seller' then
    insert into public.seller_accounts (user_id, full_name) values (new.id, left(coalesce(nullif(new.display_name, ''), split_part(coalesce(new.email, 'seller'), '@', 1), 'seller'), 200)) on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists profiles_type_row_t on public.profiles;
create trigger profiles_type_row_t after insert on public.profiles for each row execute function public.profiles_type_row();
insert into public.partner_accounts (user_id, business_name) select id, left(coalesce(nullif(display_name, ''), split_part(coalesce(email, 'partner'), '@', 1), 'partner'), 200) from public.profiles where account_type = 'partner' on conflict do nothing;
insert into public.seller_accounts  (user_id, full_name)     select id, left(coalesce(nullif(display_name, ''), split_part(coalesce(email, 'seller'),  '@', 1), 'seller'),  200) from public.profiles where account_type = 'seller'  on conflict do nothing;

-- ===================== sign-up: the type comes from the entry point, never from the user's own claim to be staff / admin =====================
create or replace function public.apply_staff_invite(p_user uuid, p_email text) returns void language plpgsql security definer set search_path = '' as $$
declare v public.staff_invites;
begin
  if p_email is null then return; end if;
  if not exists (select 1 from public.profiles where id = p_user and account_type = 'staff' and is_active) then return; end if;
  select * into v from public.staff_invites where email = lower(p_email);
  if not found then return; end if;
  insert into public.staff (user_id, role_key, permissions, note, created_by) values (p_user, v.role_key, v.permissions, v.note, v.created_by)
    on conflict (user_id) do update set role_key = excluded.role_key, permissions = excluded.permissions, note = excluded.note, is_active = true, updated_at = now();
  delete from public.staff_invites where email = lower(p_email);
end $$;
revoke all on function public.apply_staff_invite(uuid, text) from public, anon, authenticated;

create or replace function public.apply_approved_application(p_user uuid, p_email text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_type text;
begin
  if p_email is null then return; end if;
  select a.partner_type into v_type from public.partner_applications a
   where a.status = 'approved' and lower(a.email) = lower(p_email) order by a.reviewed_at desc nulls last limit 1;
  if v_type is null then return; end if;
  update public.profiles set role = 'owner', owner_kinds = public.partner_type_kinds(v_type)
   where id = p_user and role = 'user' and account_type = 'partner';
end $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_type public.account_type := case m->>'account_type'
    when 'partner' then 'partner'::public.account_type
    when 'seller'  then 'seller'::public.account_type
    when 'staff'   then (case when exists (select 1 from public.staff_invites i where i.email = lower(new.email)) then 'staff'::public.account_type else 'guest'::public.account_type end)
    else 'guest'::public.account_type end;
begin
  insert into public.profiles (id, email, display_name, phone, country_code, avatar_url, account_type)
  values (
    new.id, new.email,
    nullif(left(coalesce(m->>'name', m->>'full_name', m->>'display_name', split_part(coalesce(new.email, ''), '@', 1)), 120), ''),
    nullif(left(coalesce(m->>'phone', ''), 30), ''),
    nullif(left(coalesce(m->>'countryCode', m->>'country_code', ''), 8), ''),
    case when coalesce(m->>'avatar_url', m->>'picture', '') ~ '^https://' then left(coalesce(m->>'avatar_url', m->>'picture'), 2048) end,
    v_type)
  on conflict (id) do nothing;
  if new.email_confirmed_at is not null then
    perform public.apply_approved_application(new.id, new.email);
    perform public.apply_staff_invite(new.id, new.email);
  end if;
  return new;
end $$;

create or replace function public.handle_user_confirmed()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    perform public.apply_approved_application(new.id, new.email);
    perform public.apply_staff_invite(new.id, new.email);
  end if;
  return new;
end $$;

-- ===================== guards: each flow belongs to one type =====================
create or replace function public.require_account_type() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_t public.account_type; v_ok text[] := tg_argv::text[];
begin
  if (to_jsonb(new)->>'user_id') is null then return new; end if;
  select account_type into v_t from public.profiles where id = (to_jsonb(new)->>'user_id')::uuid;
  if v_t is null or v_t::text <> all (v_ok) then raise exception 'This account type cannot do this' using errcode = '42501'; end if;
  return new;
end $$;
drop trigger if exists partner_apps_type on public.partner_applications;
create trigger partner_apps_type before insert on public.partner_applications for each row execute function public.require_account_type('partner');
drop trigger if exists seller_apps_type on public.seller_applications;
create trigger seller_apps_type before insert on public.seller_applications for each row execute function public.require_account_type('seller');
drop trigger if exists staff_type on public.staff;
create trigger staff_type before insert or update of user_id on public.staff for each row execute function public.require_account_type('staff');
drop trigger if exists bookings_type on public.bookings;
create trigger bookings_type before insert on public.bookings for each row execute function public.require_account_type('guest', 'seller');
drop trigger if exists reviews_type on public.reviews;
create trigger reviews_type before insert on public.reviews for each row execute function public.require_account_type('guest');
drop trigger if exists favorites_type on public.favorites;
create trigger favorites_type before insert on public.favorites for each row execute function public.require_account_type('guest');

-- ===================== staff are invited, never self-registered =====================
create or replace function public.admin_invite_staff(p_email text, p_role_key text, p_permissions text[], p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_bad text[]; v_mail text := lower(btrim(coalesce(p_email, ''))); v_uid uuid; v_t public.account_type;
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Invalid email' using errcode = '22023'; end if;
  select array_agg(x) into v_bad from unnest(coalesce(p_permissions, '{}')) x where x <> all (public.staff_permission_catalog());
  if v_bad is not null then raise exception 'Unknown permission: %', v_bad[1] using errcode = '22023'; end if;
  select id, account_type into v_uid, v_t from public.profiles where lower(email) = v_mail;
  if v_uid is not null and v_t <> 'staff' then raise exception 'This email is already registered as a different account type' using errcode = '23505'; end if;
  insert into public.staff_invites (email, role_key, permissions, note)
    values (v_mail, coalesce(nullif(p_role_key, ''), 'custom'), (select coalesce(array_agg(distinct x), '{}') from unnest(coalesce(p_permissions, '{}')) x), left(p_note, 500))
  on conflict (email) do update set role_key = excluded.role_key, permissions = excluded.permissions, note = excluded.note;
  if v_uid is not null then perform public.apply_staff_invite(v_uid, v_mail); end if;   -- already activated: applies at once
  perform public.audit('staff_invited', 'staff_invite', v_mail, jsonb_build_object('role_key', p_role_key, 'permissions', p_permissions));
  return jsonb_build_object('email', v_mail, 'active', v_uid is not null);
end $$;
grant execute on function public.admin_invite_staff(text, text, text[], text) to authenticated;

create or replace function public.admin_cancel_staff_invite(p_email text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.staff_invites where email = lower(btrim(p_email));
end $$;
grant execute on function public.admin_cancel_staff_invite(text) to authenticated;

create or replace function public.admin_list_staff() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(r order by r->>'created_at' desc) from (
      select jsonb_build_object('uid', s.user_id, 'name', p.display_name, 'email', p.email, 'phone', p.phone, 'role_key', s.role_key,
             'permissions', s.permissions, 'active', s.is_active and p.is_active, 'note', s.note, 'created_at', s.created_at, 'pending', false) r
        from public.staff s join public.profiles p on p.id = s.user_id
      union all
      select jsonb_build_object('uid', null, 'name', null, 'email', i.email, 'phone', null, 'role_key', i.role_key,
             'permissions', i.permissions, 'active', false, 'note', i.note, 'created_at', i.created_at, 'pending', true)
        from public.staff_invites i) q), '[]'::jsonb);
end $$;
grant execute on function public.admin_list_staff() to authenticated;

-- legacy rows that still mix types (should be empty; resolve them by hand): 
--   select id, email, role, account_type, is_seller from public.profiles where not ((role='super_admin')=(account_type='admin') and (role<>'owner' or account_type='partner') and (not is_seller or account_type='seller'));
