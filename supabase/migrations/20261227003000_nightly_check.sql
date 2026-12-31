-- Payments that can't go wrong, 4: somebody hears about it, and every night Stripe is compared with our table.

-- One run of the check: what it found, and what it put right itself.
create table private.checks (
  id bigint primary key generated always as identity,
  asked_at timestamptz not null default now(),
  started_at timestamptz,
  done_at timestamptz,
  -- {"subscriptions": 250, "found": ["…"]}
  answer jsonb
);
alter table private.checks enable row level security;

-- By hand any time: select private.check_payments(); and a minute later select * from private.checks order by id desc;
create function private.check_payments() returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.checks where started_at is null) then insert into private.checks default values; end if;
  delete from private.checks where asked_at < now() - interval '90 days';
  perform net.http_post(url := 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/money', body := '{}'::jsonb,
    timeout_milliseconds := 60000);
  return 'Asked. In a minute: select * from private.checks order by id desc limit 1;';
end $$;
revoke execute on function private.check_payments() from public;
select cron.schedule('payments-check', '10 8 * * *', 'select private.check_payments()');

create function public.next_check() returns bigint
language sql security definer set search_path = '' as $$
  update private.checks set started_at = now() where id = (select id from private.checks where started_at is null
    order by id limit 1 for update skip locked) returning id;
$$;
create function public.check_done(which bigint, said jsonb) returns void
language sql security definer set search_path = '' as $$ update private.checks set answer = said, done_at = now() where id = which $$;

-- Which of these messages from Stripe never arrived.
create function public.never_came(ids text[]) returns setof text
language sql stable security definer set search_path = '' as $$
  select i from unnest(ids) i where not exists (select 1 from public.stripe_events e where e.id = i);
$$;

-- An alert is told once. The same thing again after a quiet week is told again.
create or replace function public.raise_alert(what text, words text) returns void
language sql security definer set search_path = '' as $$
  insert into private.alerts as a (what, words) values (left($1, 200), left($2, 2000))
    on conflict (what) do update set times = a.times + 1, words = excluded.words, last_at = now(),
      told_at = case when a.last_at > now() - interval '7 days' then a.told_at end;
$$;
create function public.untold() returns table (what text, words text)
language sql security definer set search_path = '' as $$
  update private.alerts a set told_at = now() where a.what in (
    select w.what from private.alerts w where w.told_at is null order by w.last_at limit 20 for update skip locked)
  returning a.what, a.words;
$$;
-- The email didn't go out: again next time.
create function public.not_told(whats text[]) returns void
language sql security definer set search_path = '' as $$ update private.alerts set told_at = null where what = any(whats) $$;
create function private.tell() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(url := 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/money', body := '{}'::jsonb);
  return null;
end $$;
create trigger alerts_tell after insert on private.alerts for each statement execute function private.tell();

do $$ declare f text; begin
  foreach f in array array['next_check()', 'check_done(bigint, jsonb)', 'never_came(text[])', 'untold()', 'not_told(text[])'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
revoke execute on function private.tell() from public;
