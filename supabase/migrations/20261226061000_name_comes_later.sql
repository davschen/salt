-- A new person's name comes after the code, so the account exists before salt knows it. Until then
-- they're "New cook": never any part of their email address. `named` tells that from a real name.
alter table public.profiles add column named boolean not null default true;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  given text := left(trim(coalesce(new.raw_user_meta_data ->> 'name', '')), 60);
begin
  insert into public.profiles (id, name, named)
  values (new.id, coalesce(nullif(given, ''), 'New cook'), given <> '');
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Giving a name is changing it: the app can't set `named` itself.
create function private.name_given() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.named := true;
  return new;
end $$;
revoke execute on function private.name_given() from public, anon, authenticated;
create trigger name_given before update of name on public.profiles
  for each row when (new.name is distinct from old.name) execute function private.name_given();
