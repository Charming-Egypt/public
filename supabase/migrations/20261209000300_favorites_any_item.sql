-- Favorites for every kind of item (hotels, trips, packages, transfers, restaurants, nightlife).
-- Restaurants / nightlife live in the content repo (not in public.properties), so the foreign key to properties is dropped; a favorite is just (user, item id).
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.favorites'::regclass and contype = 'f' and confrelid = 'public.properties'::regclass loop
    execute format('alter table public.favorites drop constraint %I', c);
  end loop;
end $$;
-- keep the table clean: ids are short plain ids
alter table public.favorites drop constraint if exists favorites_property_id_len;
alter table public.favorites add constraint favorites_property_id_len check (char_length(property_id) between 1 and 80);
