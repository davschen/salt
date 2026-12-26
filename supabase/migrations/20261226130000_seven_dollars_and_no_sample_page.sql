-- A new creator's price starts at $7 (owner, 2026-12-26). Nobody's price that's there changes.
alter table public.profiles alter column price_cents set default 700;

-- The sample creator isn't a real person, so she has no page on the web either (owner, 2026-12-26).
-- Nobody has, until the owner says so: then this is the one function to change.
create or replace function private.page_open(person public.profiles) returns boolean
language sql immutable set search_path = '' as $$ select false $$;
