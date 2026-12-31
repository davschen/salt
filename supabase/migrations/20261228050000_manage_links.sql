-- cookwithsalt.com/subscriptions: a link by email that opens Stripe's page with somebody's subscriptions. Good for an hour, once.
create table private.manage_links (
  hash bytea primary key,
  person_id uuid not null references public.profiles on delete cascade,
  until_at timestamptz not null default now() + interval '1 hour'
);
create index manage_links_person on private.manage_links (person_id);
alter table private.manage_links enable row level security;

create function public.manage_link(person uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  delete from private.manage_links where until_at < now();
  insert into private.manage_links (hash, person_id) values (sha256(token::bytea), person);
  return token;
end $$;
-- Whose it is, and it's used up. Null: over, used, or never one.
create function public.use_manage_link(token text) returns uuid
language sql security definer set search_path = '' as $$
  delete from private.manage_links where hash = sha256(token::bytea) and until_at > now() returning person_id;
$$;
do $$ declare f text; begin
  foreach f in array array['manage_link(uuid)', 'use_manage_link(text)', 'runs_salt(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
