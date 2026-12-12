-- =====================================================================
-- Total separation of account types.
--   accounts          : identity only (id, email, name, phone, avatar, language, active flag, account_type)
--   guest_accounts    : country, loyalty tier, completed bookings, total spent
--   partner_accounts  : business name, approval, listing types, commission override, listing cap
--   seller_accounts   : name, approval, referral code, commission override
--   admin_accounts    : the super admin
--   staff             : employees and their permissions (created only from an invitation)
-- Every type keeps its own data in its own table. `public.profiles` stays as a read / write VIEW over those tables so the
-- existing functions, policies and clients keep working unchanged; it holds no data of its own.
-- Run after 20261206000100_account_types.sql.
-- =====================================================================

-- ---------- 1. the type tables ----------
create table if not exists public.guest_accounts (
  user_id            uuid primary key references public.profiles (id) on delete cascade,
  country_code       text check (country_code is null or char_length(country_code) <= 8),
  loyalty_tier       smallint not null default 0 check (loyalty_tier between 0 and 3),
  completed_bookings integer  not null default 0,
  total_spent        numeric(12,2) not null default 0
);
create table if not exists public.admin_accounts (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.partner_accounts
  add column if not exists approved        boolean not null default false,
  add column if not exists owner_kinds     public.property_kind[] not null default '{}',
  add column if not exists commission_rate numeric(5,4) check (commission_rate is null or commission_rate between 0 and 1),
  add column if not exists max_items       integer check (max_items is null or max_items >= 0);
alter table public.seller_accounts
  add column if not exists approved        boolean not null default false,
  add column if not exists seller_code     text check (seller_code is null or seller_code ~ '^[A-Z0-9]{4,12}$'),
  add column if not exists commission_rate numeric(5,4) check (commission_rate is null or commission_rate between 0 and 1),
  add column if not exists seller_verified boolean not null default false,
  add column if not exists seller_flagged  boolean not null default false,
  add column if not exists seller_deposit_ok boolean not null default false,
  add column if not exists seller_deposit_max_remaining numeric(12,2) not null default 5000 check (seller_deposit_max_remaining >= 0),
  add column if not exists seller_daily_limit numeric(12,2) not null default 30000 check (seller_daily_limit >= 0);

-- ---------- 2. copy the existing data ----------
insert into public.guest_accounts (user_id, country_code, loyalty_tier, completed_bookings, total_spent)
  select id, country_code, loyalty_tier, completed_bookings, total_spent from public.profiles where account_type = 'guest' on conflict do nothing;
insert into public.admin_accounts (user_id) select id from public.profiles where account_type = 'admin' on conflict do nothing;
update public.partner_accounts x set approved = (p.role = 'owner'), owner_kinds = p.owner_kinds, commission_rate = p.commission_rate, max_items = p.max_items
  from public.profiles p where p.id = x.user_id;
update public.seller_accounts x set approved = p.is_seller, seller_code = p.seller_code, commission_rate = p.commission_rate, seller_verified = p.seller_verified, seller_flagged = p.seller_flagged,
       seller_deposit_ok = p.seller_deposit_ok, seller_deposit_max_remaining = p.seller_deposit_max_remaining, seller_daily_limit = p.seller_daily_limit
  from public.profiles p where p.id = x.user_id;
create unique index if not exists seller_accounts_code_key on public.seller_accounts (seller_code) where seller_code is not null;

-- ---------- 3. the old table becomes `accounts` (foreign keys follow it); its policies and the moved columns go ----------
drop policy if exists profiles_select       on public.profiles;
drop policy if exists profiles_update_own   on public.profiles;
drop policy if exists profiles_staff_read   on public.profiles;
drop trigger if exists profiles_type_row_t  on public.profiles;
alter table public.profiles drop constraint if exists profiles_account_type_ok;
alter table public.profiles drop constraint if exists profiles_tier;
alter table public.profiles drop constraint if exists profiles_cc_len;
drop index if exists public.profiles_staff_idx;
drop index if exists public.profiles_seller_code_key;
alter table public.profiles rename to accounts;
alter table public.accounts
  drop column role, drop column owner_kinds, drop column country_code, drop column commission_rate, drop column max_items,
  drop column loyalty_tier, drop column completed_bookings, drop column total_spent, drop column is_seller, drop column seller_code,
  drop column seller_verified, drop column seller_flagged, drop column seller_deposit_ok, drop column seller_deposit_max_remaining, drop column seller_daily_limit;
alter index if exists public.profiles_email_idx rename to accounts_email_idx;
alter index if exists public.profiles_created_idx rename to accounts_created_idx;
alter table public.accounts rename constraint profiles_name_len to accounts_name_len;
alter table public.accounts rename constraint profiles_phone_len to accounts_phone_len;
alter table public.accounts rename constraint profiles_avatar_len to accounts_avatar_len;
alter table public.accounts rename constraint profiles_locale to accounts_locale;
alter trigger profiles_touch on public.accounts rename to accounts_touch;  

-- ---------- 4. `profiles`: a view over the type tables (same columns as before) ----------
create view public.profiles with (security_invoker = true) as
select a.id,
       (case when a.account_type = 'admin' then 'super_admin' when coalesce(p.approved, false) then 'owner' else 'user' end)::public.user_role as role,
       coalesce(p.owner_kinds, '{}'::public.property_kind[]) as owner_kinds,
       a.email, a.display_name, a.phone, g.country_code, a.avatar_url, a.locale,
       coalesce(p.commission_rate, s.commission_rate) as commission_rate,
       p.max_items,
       coalesce(g.loyalty_tier, 0)::smallint as loyalty_tier,
       coalesce(g.completed_bookings, 0) as completed_bookings,
       coalesce(g.total_spent, 0)::numeric(12,2) as total_spent,
       a.is_active, a.created_at, a.updated_at,
       coalesce(s.approved, false) as is_seller,
       s.seller_code,
       coalesce(s.seller_verified, false) as seller_verified, coalesce(s.seller_flagged, false) as seller_flagged, coalesce(s.seller_deposit_ok, false) as seller_deposit_ok,
       coalesce(s.seller_deposit_max_remaining, 5000)::numeric(12,2) as seller_deposit_max_remaining, coalesce(s.seller_daily_limit, 30000)::numeric(12,2) as seller_daily_limit,
       a.account_type
  from public.accounts a
  left join public.guest_accounts   g on g.user_id = a.id
  left join public.partner_accounts p on p.user_id = a.id
  left join public.seller_accounts  s on s.user_id = a.id;

-- writes go to the table of the account's own type; a value that does not belong to the type is refused (or ignored for statistics)
create or replace function public.profiles_view_write() returns trigger language plpgsql set search_path = '' as $$
declare t public.account_type := old.account_type;
begin
  if new.display_name is distinct from old.display_name then update public.accounts set display_name = new.display_name where id = old.id; end if;
  if new.phone        is distinct from old.phone        then update public.accounts set phone = new.phone where id = old.id; end if;
  if new.avatar_url   is distinct from old.avatar_url   then update public.accounts set avatar_url = new.avatar_url where id = old.id; end if;
  if new.locale       is distinct from old.locale       then update public.accounts set locale = new.locale where id = old.id; end if;
  if new.email        is distinct from old.email        then update public.accounts set email = new.email where id = old.id; end if;
  if new.is_active    is distinct from old.is_active    then update public.accounts set is_active = new.is_active where id = old.id; end if;
  if new.account_type is distinct from old.account_type then update public.accounts set account_type = new.account_type where id = old.id; end if;   -- refused by the lock trigger

  -- guests
  if t = 'guest' then
    if new.country_code       is distinct from old.country_code       then update public.guest_accounts set country_code = new.country_code where user_id = old.id; end if;
    if new.loyalty_tier       is distinct from old.loyalty_tier       then update public.guest_accounts set loyalty_tier = new.loyalty_tier where user_id = old.id; end if;
    if new.completed_bookings is distinct from old.completed_bookings then update public.guest_accounts set completed_bookings = new.completed_bookings where user_id = old.id; end if;
    if new.total_spent        is distinct from old.total_spent        then update public.guest_accounts set total_spent = new.total_spent where user_id = old.id; end if;
  end if;

  -- role
  if new.role is distinct from old.role then
    if new.role = 'owner' then
      if t <> 'partner' then raise exception 'Only a partner account can be an owner' using errcode = '23514'; end if;
      update public.partner_accounts set approved = true where user_id = old.id;
    elsif new.role = 'user' then
      if t = 'partner' then update public.partner_accounts set approved = false, owner_kinds = '{}' where user_id = old.id;
      elsif t = 'admin' then raise exception 'A super admin account cannot be demoted' using errcode = '23514'; end if;
    elsif new.role = 'super_admin' then
      if t = 'admin' then null;
      elsif t = 'guest' and session_user in ('postgres', 'supabase_admin') then   -- bootstrap by a database administrator only
        update public.accounts set account_type = 'admin' where id = old.id;
        delete from public.guest_accounts where user_id = old.id;
        insert into public.admin_accounts (user_id) values (old.id) on conflict do nothing;
      else raise exception 'Only an admin account can be a super admin' using errcode = '23514'; end if;
    end if;
  end if;

  -- partner data
  if new.owner_kinds is distinct from old.owner_kinds then
    if t = 'partner' then update public.partner_accounts set owner_kinds = new.owner_kinds where user_id = old.id;
    elsif cardinality(new.owner_kinds) > 0 then raise exception 'Only a partner account has listing types' using errcode = '23514'; end if;
  end if;
  if new.max_items is distinct from old.max_items then
    if t = 'partner' then update public.partner_accounts set max_items = new.max_items where user_id = old.id;
    elsif new.max_items is not null then raise exception 'Only a partner account has a listing cap' using errcode = '23514'; end if;
  end if;

  -- seller data
  if new.is_seller is distinct from old.is_seller then
    if t = 'seller' then update public.seller_accounts set approved = new.is_seller where user_id = old.id;
    elsif new.is_seller then raise exception 'Only a seller account can be a seller' using errcode = '23514'; end if;
  end if;
  if new.seller_code is distinct from old.seller_code then
    if t = 'seller' then update public.seller_accounts set seller_code = new.seller_code where user_id = old.id;
    elsif new.seller_code is not null then raise exception 'Only a seller account has a referral code' using errcode = '23514'; end if;
  end if;

  if new.seller_verified is distinct from old.seller_verified or new.seller_flagged is distinct from old.seller_flagged or new.seller_deposit_ok is distinct from old.seller_deposit_ok
     or new.seller_deposit_max_remaining is distinct from old.seller_deposit_max_remaining or new.seller_daily_limit is distinct from old.seller_daily_limit then
    if t <> 'seller' then raise exception 'Only a seller account has seller controls' using errcode = '23514'; end if;
    update public.seller_accounts set seller_verified = new.seller_verified, seller_flagged = new.seller_flagged, seller_deposit_ok = new.seller_deposit_ok,
           seller_deposit_max_remaining = new.seller_deposit_max_remaining, seller_daily_limit = new.seller_daily_limit where user_id = old.id;
  end if;

  -- commission override: the partner's or the seller's own
  if new.commission_rate is distinct from old.commission_rate then
    if t = 'partner' then update public.partner_accounts set commission_rate = new.commission_rate where user_id = old.id;
    elsif t = 'seller' then update public.seller_accounts set commission_rate = new.commission_rate where user_id = old.id;
    elsif new.commission_rate is not null then raise exception 'This account type has no commission' using errcode = '23514'; end if;
  end if;
  return new;
end $$;
create trigger profiles_view_update instead of update on public.profiles for each row execute function public.profiles_view_write();

create or replace function public.profiles_view_delete() returns trigger language plpgsql set search_path = '' as $$
begin delete from public.accounts where id = old.id; return old; end $$;
create trigger profiles_view_del instead of delete on public.profiles for each row execute function public.profiles_view_delete();

-- ---------- 5. each type table only holds its own type ----------
drop trigger if exists guest_type on public.guest_accounts;
create trigger guest_type   before insert on public.guest_accounts   for each row execute function public.require_account_type('guest');
drop trigger if exists partner_type on public.partner_accounts;
create trigger partner_type before insert on public.partner_accounts for each row execute function public.require_account_type('partner');
drop trigger if exists seller_type on public.seller_accounts;
create trigger seller_type  before insert on public.seller_accounts  for each row execute function public.require_account_type('seller');
drop trigger if exists admin_type on public.admin_accounts;
create trigger admin_type   before insert on public.admin_accounts   for each row execute function public.require_account_type('admin');
-- (require_account_type reads accounts through the view, so make it read the table directly)
create or replace function public.require_account_type() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_t public.account_type; v_ok text[] := tg_argv::text[];
begin
  if (to_jsonb(new)->>'user_id') is null then return new; end if;
  select account_type into v_t from public.accounts where id = (to_jsonb(new)->>'user_id')::uuid;
  if v_t is null or v_t::text <> all (v_ok) then raise exception 'This account type cannot do this' using errcode = '42501'; end if;
  return new;
end $$;

-- ---------- 6. sign-up creates the identity row and the row of its own type ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_type public.account_type := case m->>'account_type'
    when 'partner' then 'partner'::public.account_type
    when 'seller'  then 'seller'::public.account_type
    when 'staff'   then (case when exists (select 1 from public.staff_invites i where i.email = lower(new.email)) then 'staff'::public.account_type else 'guest'::public.account_type end)
    else 'guest'::public.account_type end;
  v_name text := nullif(left(coalesce(m->>'name', m->>'full_name', m->>'display_name', split_part(coalesce(new.email, ''), '@', 1)), 120), '');
begin
  insert into public.accounts (id, email, display_name, phone, avatar_url, account_type)
  values (new.id, new.email, v_name, nullif(left(coalesce(m->>'phone', ''), 30), ''),
          case when coalesce(m->>'avatar_url', m->>'picture', '') ~ '^https://' then left(coalesce(m->>'avatar_url', m->>'picture'), 2048) end, v_type)
  on conflict (id) do nothing;
  if found then
    if v_type = 'guest' then
      insert into public.guest_accounts (user_id, country_code) values (new.id, nullif(left(coalesce(m->>'countryCode', m->>'country_code', ''), 8), ''));
    elsif v_type = 'partner' then
      insert into public.partner_accounts (user_id, business_name) values (new.id, left(coalesce(v_name, 'partner'), 200));
    elsif v_type = 'seller' then
      insert into public.seller_accounts (user_id, full_name) values (new.id, left(coalesce(v_name, 'seller'), 200));
    end if;
  end if;
  if new.email_confirmed_at is not null then
    perform public.apply_approved_application(new.id, new.email);
    perform public.apply_staff_invite(new.id, new.email);
  end if;
  return new;
end $$;
drop function if exists public.profiles_type_row();

-- ---------- 7. access ----------
alter table public.accounts       enable row level security;
alter table public.guest_accounts enable row level security;
alter table public.admin_accounts enable row level security;
do $$ declare t text; begin
  foreach t in array array['accounts', 'guest_accounts', 'partner_accounts', 'seller_accounts', 'admin_accounts'] loop
    execute format('drop policy if exists %I on public.%I', t || '_self', t);
    execute format('drop policy if exists %I on public.%I', t || '_staff', t);
  end loop;
end $$;
create policy accounts_self         on public.accounts         for select to authenticated using (id = (select auth.uid()) or (select public.is_super_admin()));
create policy accounts_update_own   on public.accounts         for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy guest_accounts_self   on public.guest_accounts   for select to authenticated using (user_id = (select auth.uid()) or (select public.is_super_admin()));
create policy guest_accounts_update on public.guest_accounts   for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy admin_accounts_self   on public.admin_accounts   for select to authenticated using (user_id = (select auth.uid()) or (select public.is_super_admin()));
-- employees with the matching permission read the lists they manage
create policy accounts_staff        on public.accounts         for select to authenticated using ((select public.has_perm('customers.view') or public.has_perm('sellers.view') or public.has_perm('sellers.manage') or public.has_perm('catalog.manage')));
create policy guest_accounts_staff  on public.guest_accounts   for select to authenticated using ((select public.has_perm('customers.view')));
create policy partner_accounts_staff on public.partner_accounts for select to authenticated using ((select public.has_perm('customers.view') or public.has_perm('sellers.view') or public.has_perm('sellers.manage') or public.has_perm('catalog.manage')));
create policy seller_accounts_staff on public.seller_accounts  for select to authenticated using ((select public.has_perm('sellers.view') or public.has_perm('sellers.manage')));

revoke all on public.accounts, public.guest_accounts, public.partner_accounts, public.seller_accounts, public.admin_accounts, public.profiles from anon, authenticated;
grant select on public.accounts, public.guest_accounts, public.partner_accounts, public.seller_accounts, public.admin_accounts to authenticated;
grant update (display_name, phone, avatar_url, locale) on public.accounts to authenticated;   -- NOT type / active flag / email
grant update (country_code) on public.guest_accounts to authenticated;
grant select, update on public.profiles to authenticated;
grant all on public.accounts, public.guest_accounts, public.partner_accounts, public.seller_accounts, public.admin_accounts, public.profiles to service_role;
