-- Payments that can't go wrong, 5: leaving. A creator somebody pays goes when the last paid month ends: until then the
-- people who pay keep the recipes, and nobody else sees them.
alter table public.profiles add column leaving_at timestamptz;
revoke update (leaving_at) on public.profiles from authenticated, anon;
create index profiles_leaving on public.profiles (leaving_at) where leaving_at is not null;

-- Everyone you don't see: blocked by either of you, suspended, or leaving and you don't pay them.
create or replace function private.hidden_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select blocked_id from public.blocks where blocker_id = (select auth.uid())
  union
  select blocker_id from public.blocks where blocked_id = (select auth.uid())
  union
  select id from public.profiles
    where suspended_at is not null and id is distinct from (select auth.uid())
  union
  select p.id from public.profiles p
    where p.leaving_at is not null and p.id is distinct from (select auth.uid())
      and not exists (select 1 from public.subscriptions s where s.creator_id = p.id and s.fan_id = (select auth.uid()))
$$;
-- To open everybody's page on the web, take the "false and" out. Who's leaving has none.
create or replace function private.page_open(person public.profiles) returns boolean
language sql immutable set search_path = '' as $$ select false and person.leaving_at is null $$;

create or replace function public.my_terms() returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('fee_percent', fee_percent, 'fee_until', fee_until,
    'payouts_ready', payouts_ready, 'email_on_publish', email_on_publish, 'ai_yes', public.may_read(id),
    'leaving_at', leaving_at)
  from public.profiles where id = (select auth.uid());
$$;

-- Whose last paid month is over.
create function public.gone_by_now() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.profiles where leaving_at < now() order by leaving_at limit 20;
$$;

-- Days a creator's subscribers paid for and couldn't watch (Salt suspended them), back to each subscriber:
-- select private.refund_days('creator id', '2027-01-04', '2027-01-09', 'why');  Without the second day: until each
-- one's paid month ends. It makes one refund for each payment (private.refunds), in the next minute.
create table private.day_refunds (
  id bigint primary key generated always as identity,
  creator_id uuid not null,
  from_at timestamptz not null,
  until_at timestamptz check (until_at > from_at),
  why text not null check (char_length(why) between 1 and 150),
  asked_at timestamptz not null default now(),
  done_at timestamptz,
  unique nulls not distinct (creator_id, from_at, until_at)
);
alter table private.day_refunds enable row level security;
create function private.refund_days(creator uuid, from_at timestamptz, until_at timestamptz, why text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.day_refunds (creator_id, from_at, until_at, why) values ($1, $2, $3, $4) on conflict do nothing;
  if not found then return 'Asked for these days before'; end if;
  perform net.http_post(url := 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/money', body := '{}'::jsonb,
    timeout_milliseconds := 60000);
  return 'Asked. In a minute: select * from private.refunds order by id desc;';
end $$;
revoke execute on function private.refund_days(uuid, timestamptz, timestamptz, text) from public;
create function public.days_to_refund() returns table (id bigint, creator uuid, from_at timestamptz, until_at timestamptz, why text)
language sql stable security definer set search_path = '' as $$
  select id, creator_id, from_at, until_at, why from private.day_refunds where done_at is null order by id limit 5;
$$;
-- One payment's part of it. The same payment for the same days is asked for once.
create function public.ask_refund(payment text, why text, cents int) returns void
language sql security definer set search_path = '' as $$
  insert into private.refunds (payment, why, cents) values ($1, $2, $3) on conflict do nothing;
$$;
create function public.days_done(which bigint) returns void
language sql security definer set search_path = '' as $$ update private.day_refunds set done_at = now() where id = which $$;

do $$ declare f text; begin
  foreach f in array array['gone_by_now()', 'days_to_refund()', 'ask_refund(text, text, int)', 'days_done(bigint)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
