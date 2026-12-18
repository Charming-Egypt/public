-- =====================================================================
-- Booking activation (per owner).
--   * Anyone can open an owner account straight away (claim_owner) and publish items; the super admin still approves every listing.
--   * The site stays a tourist GUIDE. An owner's items become bookable ONLY after the owner sends the documents required for his
--     section (submit_booking_activation) and the super admin approves them (admin_decide_booking_activation).
--   * partner_accounts.booking_enabled is the switch; properties.bookable mirrors it (and the super admin can flag platform-owned items).
--   * guard_disabled_sections(): in "guide" mode a booking is refused unless the property is bookable.
-- UNTESTED against a real database — run it once in the SQL editor after 20261216000100.
-- =====================================================================
alter table public.partner_accounts add column if not exists booking_enabled    boolean not null default false;
alter table public.partner_accounts add column if not exists booking_enabled_at timestamptz;
alter table public.properties       add column if not exists bookable           boolean not null default false;
create index if not exists properties_bookable_idx on public.properties (bookable) where bookable;

-- ---- which documents each section must send --------------------------------------------------------------------
create or replace function public.activation_docs(p_kinds public.property_kind[])
returns text[] language sql immutable set search_path = '' as $$
  select coalesce(array_agg(distinct d order by d), '{}'::text[])
    from unnest(p_kinds) k,
         lateral unnest(case k::text
           when 'photographer' then array['ownerId', 'taxCard', 'signedContract']
           when 'transfer'     then array['commercialRegistration', 'taxCard', 'ownerId', 'license', 'vehicleLicense', 'signedContract']
           else                     array['commercialRegistration', 'taxCard', 'ownerId', 'license', 'signedContract']
         end) d
$$;

create table if not exists public.booking_activations (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  kinds         public.property_kind[] not null,
  business_name text not null,
  contact_name  text not null,
  phone         text not null,
  message       text,
  documents     jsonb not null default '[]'::jsonb,
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'revoked')),
  admin_note    text,
  reviewed_by   uuid,
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists booking_activations_user_idx   on public.booking_activations (user_id, created_at desc);
create index if not exists booking_activations_status_idx on public.booking_activations (status, created_at desc);
alter table public.booking_activations enable row level security;   -- no policies: everything goes through the functions below
revoke all on public.booking_activations from anon, authenticated;

-- ---- 1) an owner account is created at once (no application) ------------------------------------------------------
create or replace function public.claim_owner(p_kind text, p_business text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_kinds public.property_kind[] := public.partner_type_kinds(p_kind); v_acc public.accounts;
begin
  if v_uid is null then raise exception 'Login required' using errcode = '28000'; end if;
  if cardinality(v_kinds) = 0 then raise exception 'Unsupported account type' using errcode = '22023'; end if;
  select * into v_acc from public.accounts where id = v_uid;
  if not found or v_acc.account_type <> 'partner' then raise exception 'forbidden' using errcode = '42501'; end if;
  if exists (select 1 from public.partner_accounts where user_id = v_uid and approved) then return false; end if;   -- already an owner
  insert into public.partner_accounts (user_id, business_name, approved, owner_kinds)
  values (v_uid, left(coalesce(nullif(btrim(p_business), ''), nullif(v_acc.display_name, ''), split_part(coalesce(v_acc.email, 'partner'), '@', 1), 'partner'), 200), true, v_kinds)
  on conflict (user_id) do update set approved = true, owner_kinds = excluded.owner_kinds;
  perform public.audit('owner_signup', 'partner_account', v_uid::text, jsonb_build_object('kind', p_kind));
  return true;
end $$;
revoke all on function public.claim_owner(text, text) from public, anon;
grant execute on function public.claim_owner(text, text) to authenticated;

-- ---- 2) the owner asks for the booking system ------------------------------------------------------------------------
create or replace function public.submit_booking_activation(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid  uuid := (select auth.uid());
  v_pa   public.partner_accounts;
  v_docs jsonb := case when jsonb_typeof(p->'documents') = 'array' then p->'documents' else '[]'::jsonb end;
  v_need text[]; v_row public.booking_activations;
begin
  if v_uid is null then raise exception 'Login required' using errcode = '28000'; end if;
  select * into v_pa from public.partner_accounts where user_id = v_uid and approved;
  if not found then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_pa.booking_enabled then raise exception 'The booking system is already active on this account' using errcode = '22023'; end if;
  if exists (select 1 from public.booking_activations where user_id = v_uid and status = 'pending') then
    raise exception 'You already have a request under review' using errcode = '23505';
  end if;
  if char_length(btrim(coalesce(p->>'businessName', ''))) < 1 or char_length(btrim(coalesce(p->>'contactName', ''))) < 1
     or char_length(btrim(coalesce(p->>'phone', ''))) < 3 then
    raise exception 'Business name, contact person and phone are required' using errcode = '22023';
  end if;
  v_need := public.activation_docs(v_pa.owner_kinds);
  if exists (select 1 from unnest(v_need) k
              where not exists (select 1 from jsonb_array_elements(v_docs) d where d->>'name' like k || '\_%' and length(coalesce(d->>'data', '')) > 100)) then
    raise exception 'All the required documents must be uploaded' using errcode = '22023';
  end if;
  insert into public.booking_activations (user_id, kinds, business_name, contact_name, phone, message, documents)
  values (v_uid, v_pa.owner_kinds, left(btrim(p->>'businessName'), 200), left(btrim(p->>'contactName'), 120), left(btrim(p->>'phone'), 30),
          nullif(left(btrim(coalesce(p->>'message', '')), 4000), ''), v_docs)
  returning * into v_row;
  perform public.audit('booking_activation_request', 'booking_activation', v_row.id::text, jsonb_build_object('kinds', v_pa.owner_kinds));
  return jsonb_build_object('id', v_row.id, 'status', v_row.status, 'createdAt', v_row.created_at);
end $$;
revoke all on function public.submit_booking_activation(jsonb) from public, anon;
grant execute on function public.submit_booking_activation(jsonb) to authenticated;

create or replace function public.my_booking_activation()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_pa public.partner_accounts; v_last public.booking_activations;
begin
  if v_uid is null then return 'null'::jsonb; end if;
  select * into v_pa from public.partner_accounts where user_id = v_uid;
  if not found then return 'null'::jsonb; end if;
  select * into v_last from public.booking_activations where user_id = v_uid order by created_at desc limit 1;
  return jsonb_build_object('enabled', v_pa.booking_enabled, 'enabledAt', v_pa.booking_enabled_at, 'kinds', v_pa.owner_kinds, 'required', to_jsonb(public.activation_docs(v_pa.owner_kinds)),
    'status', v_last.status, 'note', v_last.admin_note, 'businessName', v_last.business_name, 'createdAt', v_last.created_at, 'reviewedAt', v_last.reviewed_at);
end $$;
revoke all on function public.my_booking_activation() from public, anon;
grant execute on function public.my_booking_activation() to authenticated;

-- ---- 3) the super admin reviews ----------------------------------------------------------------------------------------
create or replace function public.admin_list_booking_activations()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'userId', r.user_id, 'kinds', r.kinds, 'businessName', r.business_name, 'contactName', r.contact_name,
            'phone', r.phone, 'email', a.email, 'message', r.message, 'status', r.status, 'adminNote', r.admin_note, 'createdAt', r.created_at, 'reviewedAt', r.reviewed_at,
            'enabled', coalesce(pa.booking_enabled, false),
            'docs', (select coalesce(jsonb_agg(d->>'name'), '[]'::jsonb) from jsonb_array_elements(r.documents) d)) order by (r.status = 'pending') desc, r.created_at desc)
     from public.booking_activations r left join public.accounts a on a.id = r.user_id left join public.partner_accounts pa on pa.user_id = r.user_id), '[]'::jsonb);
end $$;
revoke all on function public.admin_list_booking_activations() from public, anon;
grant execute on function public.admin_list_booking_activations() to authenticated;

create or replace function public.admin_get_booking_activation(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r public.booking_activations;
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into r from public.booking_activations where id = p_id;
  if not found then raise exception 'Request not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('id', r.id, 'documents', r.documents);
end $$;
revoke all on function public.admin_get_booking_activation(uuid) from public, anon;
grant execute on function public.admin_get_booking_activation(uuid) to authenticated;

create or replace function public.admin_decide_booking_activation(p_id uuid, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.booking_activations;
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('approved', 'rejected') then raise exception 'Invalid status' using errcode = '22023'; end if;
  update public.booking_activations set status = p_status, admin_note = left(p_note, 1000), reviewed_by = (select auth.uid()), reviewed_at = now()
   where id = p_id and status = 'pending' returning * into r;
  if not found then raise exception 'This request was already decided' using errcode = 'P0002'; end if;
  if p_status = 'approved' then
    update public.partner_accounts set booking_enabled = true, booking_enabled_at = now() where user_id = r.user_id;
    insert into public.notifications (user_id, icon, title, msg) values (r.user_id, 'fa-circle-check', 'Booking system activated',
      'Your documents were approved. Guests can now book your published items online.');
  else
    insert into public.notifications (user_id, icon, title, msg) values (r.user_id, 'fa-circle-xmark', 'Booking activation request declined',
      coalesce(nullif(left(btrim(p_note), 300), ''), 'Please review the note, fix the documents and send the request again.'));
  end if;
  perform public.audit('booking_activation_' || p_status, 'booking_activation', p_id::text, '{}'::jsonb);
end $$;
revoke all on function public.admin_decide_booking_activation(uuid, text, text) from public, anon;
grant execute on function public.admin_decide_booking_activation(uuid, text, text) to authenticated;

-- switch the booking system off again for an owner (new bookings stop at once; existing ones are untouched)
create or replace function public.admin_set_owner_booking(p_user uuid, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.is_super_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.partner_accounts set booking_enabled = p_enabled, booking_enabled_at = case when p_enabled then now() else booking_enabled_at end where user_id = p_user;
  if not found then raise exception 'Owner not found' using errcode = 'P0002'; end if;
  if not p_enabled then update public.booking_activations set status = 'revoked' where user_id = p_user and status = 'approved'; end if;
  perform public.audit('owner_booking_' || case when p_enabled then 'on' else 'off' end, 'partner_account', p_user::text, '{}'::jsonb);
end $$;
revoke all on function public.admin_set_owner_booking(uuid, boolean) from public, anon;
grant execute on function public.admin_set_owner_booking(uuid, boolean) to authenticated;

-- ---- 4) properties.bookable follows the owner's switch (platform-owned items: only the super admin sets it) ---------------
create or replace function public.properties_set_bookable() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.owner_id is not null then
    new.bookable := coalesce((select pa.booking_enabled from public.partner_accounts pa where pa.user_id = new.owner_id), false);
  elsif tg_op = 'INSERT' or not coalesce((select public.is_super_admin()), false) then
    new.bookable := case when tg_op = 'UPDATE' then old.bookable else false end;
  end if;
  return new;
end $$;
revoke all on function public.properties_set_bookable() from public, anon, authenticated;
drop trigger if exists properties_bookable_bi on public.properties;
create trigger properties_bookable_bi before insert or update on public.properties for each row execute function public.properties_set_bookable();

create or replace function public.partner_booking_sync() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.booking_enabled is distinct from old.booking_enabled then
    update public.properties set bookable = new.booking_enabled where owner_id = new.user_id;
  end if;
  return null;
end $$;
revoke all on function public.partner_booking_sync() from public, anon, authenticated;
drop trigger if exists partner_booking_sync_au on public.partner_accounts;
create trigger partner_booking_sync_au after update of booking_enabled on public.partner_accounts for each row execute function public.partner_booking_sync();
update public.properties p set bookable = pa.booking_enabled from public.partner_accounts pa where pa.user_id = p.owner_id and p.bookable is distinct from pa.booking_enabled;

-- the public site asks which published items can be booked: { "<id>": "<kind>" }
create or replace function public.public_bookable() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(id, kind::text), '{}'::jsonb) from public.properties where bookable and status = 'published'
$$;
revoke all on function public.public_bookable() from public;
grant execute on function public.public_bookable() to anon, authenticated;

-- ---- 5) the database refuses a booking in guide mode unless the item is bookable --------------------------------------
create or replace function public.guard_disabled_sections() returns trigger language plpgsql security definer set search_path = '' as $$
declare s jsonb; k text; m text;
begin
  select value -> 'sections', value ->> 'mode' into s, m from public.site_settings where id = 1;
  if coalesce(m, 'full') = 'guide' and not exists (select 1 from public.properties p where p.id = new.property_id and p.bookable) then
    raise exception 'الحجز غير متاح لهذا العنصر — الموقع دليل سياحي' using errcode = 'P0001', detail = 'guide_only';
  end if;
  k := case new.kind::text when 'hotel' then 'hotels' when 'excursion' then 'excursions' when 'package' then 'packages' when 'transfer' then 'transfers' else null end;
  if k is null then return new; end if;
  if (k = 'hotels' and coalesce(s ->> 'hotels', 'false') <> 'true') or (k <> 'hotels' and coalesce(s ->> k, 'true') = 'false') then
    raise exception 'هذا القسم مقفول حاليًا — مش متاح حجزه' using errcode = 'P0001', detail = 'section_disabled';
  end if;
  return new;
end $$;
revoke all on function public.guard_disabled_sections() from public, anon, authenticated;
notify pgrst, 'reload schema';
