-- Sign-in codes (function `code`). Supabase counts wrong guesses for each connection only, so six digits would be guessed by
-- somebody with enough of those. Here they count for each address, and what Supabase itself sends stays ten digits long.
create table private.codes (
  email text primary key,
  -- The code, signed with a key that isn't in the database.
  hash text not null,
  sent_at timestamptz not null default now(),
  -- Wrong guesses at this one.
  tries int not null default 0
);
-- Wrong guesses at an address, by the hour.
create table private.code_misses (
  email text not null,
  hour timestamptz not null default date_trunc('hour', now()),
  times int not null default 1,
  primary key (email, hour)
);
alter table private.codes enable row level security;
alter table private.code_misses enable row level security;

create function private.code_life() returns interval language sql immutable set search_path = '' as $$ select interval '15 minutes' $$;

-- How long the next code for this address is, or null within a minute of the last one. Nobody is locked out by somebody else's
-- guessing: after 30 wrong ones in a day the codes are just long.
create function public.code_length(address text) returns int
language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from private.codes c where c.email = lower(address) and c.sent_at > now() - interval '1 minute') then null
    when (select coalesce(sum(times), 0) from private.code_misses m
      where m.email = lower(address) and m.hour > now() - interval '1 day') >= 30 then 10
    else 6 end;
$$;

-- A new code. The one before it is over.
create function public.code_sent(address text, signed text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.codes as c (email, hash) values (lower(address), signed)
    on conflict (email) do update set hash = excluded.hash, sent_at = now(), tries = 0;
  -- An address isn't kept once its code is no use.
  delete from private.codes c where c.sent_at < now() - private.code_life();
  delete from private.code_misses m where m.hour < now() - interval '2 days';
end $$;
-- It couldn't be sent: another may be asked for at once.
create function public.code_unsent(address text, signed text) returns void
language sql security definer set search_path = '' as $$
  delete from private.codes c where c.email = lower(address) and c.hash = signed;
$$;

-- Whether that's the code. Once: right, it's used up. Ten wrong ones, and it's over.
create function public.code_right(address text, signed text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare it private.codes;
begin
  -- One guess at a time.
  select * into it from private.codes c where c.email = lower(address) for update;
  if it.email is null or it.tries >= 10 or it.sent_at < now() - private.code_life() then return false; end if;
  if it.hash = signed then
    delete from private.codes c where c.email = it.email;
    return true;
  end if;
  update private.codes c set tries = c.tries + 1 where c.email = it.email;
  insert into private.code_misses as m (email) values (it.email)
    on conflict (email, hour) do update set times = m.times + 1;
  return false;
end $$;

do $$ declare f text; begin
  foreach f in array array['code_length(text)', 'code_sent(text, text)', 'code_unsent(text, text)', 'code_right(text, text)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
revoke execute on function private.code_life() from public;
