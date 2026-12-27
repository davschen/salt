-- Payments that can't go wrong, 7: one place says where this copy of Salt is. The deploy writes it (private.this_is), so
-- that a second copy's nightly jobs never call the first one. Until it's written, nothing is called.
create table private.here (
  one boolean primary key default true check (one),
  -- https://….supabase.co
  url text not null check (url ~ '^https?://[^/]+$'),
  since timestamptz not null default now()
);
alter table private.here enable row level security;
-- Today's copy knows it from its own jobs. An empty one doesn't: there the jobs still say the first one's.
insert into private.here (url)
  select substring(command from 'https://[^/]+') from cron.job
    where command like '%/functions/v1/%' and exists (select 1 from public.profiles) limit 1;

create function private.this_is(where_ text) returns text
language sql security definer set search_path = '' as $$
  insert into private.here (url) values (where_) on conflict (one) do update set url = excluded.url, since = now()
  returning 'This is ' || url;
$$;
-- Calls one of our server functions. Does nothing on a copy that doesn't know where it is.
create function private.call(fn text, body jsonb default '{}', timeout_milliseconds int default 5000) returns bigint
language sql security definer set search_path = '' as $$
  select net.http_post(url := url || '/functions/v1/' || fn, body := $2, timeout_milliseconds := $3) from private.here;
$$;
revoke execute on function private.this_is(text), private.call(text, jsonb, int) from public;

-- Every job and function that had the address written in it calls that instead.
do $$
declare
  was constant text := 'net\.http_post\(url := ''https://[^/]+/functions/v1/';
  f record;
begin
  for f in select jobid, command from cron.job where command ~ was loop
    perform cron.alter_job(f.jobid, command := regexp_replace(f.command, was, 'private.call(''', 'g'));
  end loop;
  for f in select pg_get_functiondef(p.oid) as def from pg_proc p
      where p.pronamespace in ('private'::regnamespace, 'public'::regnamespace) and p.prokind = 'f' and p.prosrc ~ was loop
    execute regexp_replace(f.def, was, 'private.call(''', 'g');
  end loop;
end $$;

-- Stripe set up by the server itself (function `setup`): asked for here, by the deploy or by hand.
-- select private.set_up();  and a moment later  select * from private.setups order by id desc limit 1;
create table private.setups (
  id bigint primary key generated always as identity,
  asked_at timestamptz not null default now(),
  started_at timestamptz,
  done_at timestamptz,
  -- {"changed": ["…"], "missing": ["…"]}
  answer jsonb
);
alter table private.setups enable row level security;
create function private.set_up() returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.setups where started_at is null) then insert into private.setups default values; end if;
  perform private.call('setup', '{}'::jsonb, 60000);
  return 'Asked. In a moment: select * from private.setups order by id desc limit 1;';
end $$;
revoke execute on function private.set_up() from public;
create function public.next_setup() returns bigint
language sql security definer set search_path = '' as $$
  update private.setups set started_at = now() where id = (select id from private.setups where started_at is null
    order by id limit 1 for update skip locked) returning id;
$$;
create function public.setup_done(which bigint, said jsonb) returns void
language sql security definer set search_path = '' as $$ update private.setups set answer = said, done_at = now() where id = which $$;

-- What proves a message is from Stripe. The server makes the webhook, so nobody ever sees or types this.
create function public.stripe_secrets() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(name, decrypted_secret), '{}') from vault.decrypted_secrets where name like 'stripe_webhook%';
$$;
create function public.keep_stripe_secret(called text, secret text) returns void
language plpgsql security definer set search_path = '' as $$
declare was uuid := (select id from vault.secrets where name = called);
begin
  if called not like 'stripe_webhook%' then raise exception 'Not that one'; end if;
  if was is null then perform vault.create_secret(secret, called); else perform vault.update_secret(was, secret); end if;
end $$;
do $$ declare f text; begin
  foreach f in array array['next_setup()', 'setup_done(bigint, jsonb)', 'stripe_secrets()', 'keep_stripe_secret(text, text)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- What still has to happen before Salt takes real money or goes to Apple. Nothing left: no rows.
create or replace function private.not_ready() returns table (what text)
  language sql stable security definer set search_path = '' as $$
  select 'This copy doesn''t know where it is (private.this_is)' where not exists (select 1 from private.here)
  union all
  select 'Payments are ' || state || ' (private.payments)' from private.payments where state <> 'open'
  union all
  select 'Stripe was never set up here (private.set_up)' where not exists (select 1 from private.setups where done_at is not null)
  union all
  select 'Stripe: ' || m from (select answer from private.setups where done_at is not null order by id desc limit 1) s,
    jsonb_array_elements_text(s.answer -> 'missing') m
  union all
  select 'Alert: ' || words from private.alerts where last_at > now() - interval '2 days'
  union all
  select 'A refund isn''t done: ' || payment from private.refunds where done_at is null
  union all
  select 'A creator''s part of a refund isn''t back: ' || charge from private.money_back where not settled
  union all
  select count(*) || ' sample subscriptions are still there' from public.subscriptions where sample having count(*) > 0
  union all
  select count(*) || ' sample people are still there: delete from public.profiles where demo'
    from public.profiles where demo having count(*) > 0
  union all
  select count(*) || ' recipes of the owner''s are still there: only his own videos may stay'
    from public.recipes r join private.owners o on o.id = r.creator_id having count(*) > 0
  union all
  select 'Nobody has a page on the web yet (private.page_open)'
    where not exists (select 1 from public.profiles p where private.page_open(p))
  union all
  select 'There is no free recipe to watch' where not exists (
    select 1 from public.recipes r join public.profiles p on p.id = r.creator_id
    where r.access = 'free' and r.video_ready_at is not null and r.taken_down_at is null and not p.demo)
  union all
  select 'There is no paid recipe to unlock' where not exists (
    select 1 from public.recipes r join public.profiles p on p.id = r.creator_id
    where r.access = 'paid' and r.video_ready_at is not null and r.taken_down_at is null and not p.demo)
  union all
  select 'Reports wait for an answer' where private.gathered_reports(false) <> '[]';
$$;

-- A checkout costs us a page at Stripe each time: ten a day for each person.
insert into private.limits (what, times) values ('checkout', 10) on conflict do nothing;
-- Messages from Stripe already applied: 90 days are plenty, it never sends one again after 30.
create or replace function private.tidy_logs() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.client_logs where at < now() - interval '60 days';
  delete from cron.job_run_details where end_time < now() - interval '7 days';
  delete from public.stripe_events where processed_at < now() - interval '90 days';
end $$;
