-- Photographers become their own kind.
-- STEP 1 of 2 — run this file ALONE first, then 20261213000200_photographers.sql in a second run
-- (Postgres refuses to use a brand-new enum value in the same transaction that adds it).
alter type public.property_kind add value if not exists 'photographer';
