-- Fixes: "column a.documents does not exist" on the Seller applications page.
-- The seller_applications table in some databases never got the `documents` column (migration 20261115000200 was skipped); this adds it safely.
alter table public.seller_applications add column if not exists documents jsonb not null default '[]'::jsonb;
alter table public.partner_applications add column if not exists documents jsonb not null default '[]'::jsonb;
