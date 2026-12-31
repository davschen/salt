-- Payments that can't go wrong, 1 and 2 (docs/going-live.md).

-- One subscription for one fan and one creator. Stripe is asked for all of a pair's subscriptions, and what it says is
-- written whole. Two messages can be read at the same moment, so whoever asks takes a number first: an answer
-- is dropped when one with a higher number is already written. (Every change at Stripe sends a message after it, so
-- the highest number has always seen the last change.)
create table private.pair_syncs (
  fan_id uuid not null references public.profiles (id) on delete cascade,
  creator_id uuid not null references public.profiles (id) on delete cascade,
  asked bigint not null default 0,
  written bigint not null default 0,
  primary key (fan_id, creator_id)
);
alter table private.pair_syncs enable row level security;

-- Null: one of them isn't here any more.
create function public.sync_ticket(fan uuid, creator uuid) returns bigint
language sql security definer set search_path = '' as $$
  insert into private.pair_syncs as p (fan_id, creator_id, asked)
    select fan, creator, 1 where fan <> creator
      and exists (select 1 from public.profiles where id = fan) and exists (select 1 from public.profiles where id = creator)
    on conflict (fan_id, creator_id) do update set asked = p.asked + 1
  returning asked;
$$;

-- What Stripe said, with the number it was asked with. No `sub`: nothing they pay for is left.
-- Answers whether it was written.
create function public.sync_write(fan uuid, creator uuid, ticket bigint, sub jsonb default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  last bigint;
  was public.subscriptions;
  began timestamptz := to_timestamp((sub ->> 'started')::bigint);
begin
  select written into last from private.pair_syncs where fan_id = fan and creator_id = creator for update;
  if last is null or ticket < last then return false; end if;
  update private.pair_syncs set written = ticket where fan_id = fan and creator_id = creator;
  if sub is null then
    delete from public.subscriptions where fan_id = fan and creator_id = creator and not sample;
    return true;
  end if;
  select * into was from public.subscriptions where fan_id = fan and creator_id = creator;
  -- Another one than before, or a sample: it goes, so that joining counts and the start is right.
  if was.fan_id is not null and was.stripe_subscription_id is distinct from sub ->> 'id' then
    delete from public.subscriptions where fan_id = fan and creator_id = creator;
    was := null;
  end if;
  insert into public.subscriptions as s (fan_id, creator_id, plan, price_cents, sample, started_at,
      stripe_subscription_id, status, current_period_end, cancel_at_period_end, from_recipe)
    values (fan, creator, 'month', (sub ->> 'cents')::int, false, began, sub ->> 'id', sub ->> 'status',
      to_timestamp((sub ->> 'ends')::bigint), (sub ->> 'ending')::boolean, (sub ->> 'recipe')::uuid)
    on conflict (fan_id, creator_id) do update set price_cents = excluded.price_cents, status = excluded.status,
      current_period_end = excluded.current_period_end, cancel_at_period_end = excluded.cancel_at_period_end;
  if was.fan_id is null then
    -- Remembered after it ends, so the free trial is given once.
    insert into public.past_subscriptions (fan_id, creator_id) values (fan, creator) on conflict do nothing;
    insert into public.follows (follower_id, creator_id) values (fan, creator) on conflict do nothing;
  end if;
  return true;
end $$;

-- The switch: open; paused (nobody new, everything else goes on); closed (the same, and where every new copy starts).
-- update private.payments set state = 'paused', why = '...';
create table private.payments (
  one boolean primary key default true check (one),
  state text not null check (state in ('open', 'paused', 'closed')),
  why text,
  since timestamptz not null default now()
);
alter table private.payments enable row level security;
-- Today's copy has people in it and stays open.
insert into private.payments (state) select case when exists (select 1 from public.profiles) then 'open' else 'closed' end;
create function private.since_now() returns trigger language plpgsql set search_path = '' as $$
begin new.since := now(); return new; end $$;
create trigger payments_since before update on private.payments for each row execute function private.since_now();
create function public.payments_state() returns text
language sql stable security definer set search_path = '' as $$ select state from private.payments $$;

-- What somebody has to hear about: one row for each thing, however often it's tried.
create table private.alerts (
  what text primary key check (char_length(what) <= 200),
  words text not null check (char_length(words) <= 2000),
  times int not null default 1,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  told_at timestamptz
);
alter table private.alerts enable row level security;
create function public.raise_alert(what text, words text) returns void
language sql security definer set search_path = '' as $$
  insert into private.alerts as a (what, words) values (left($1, 200), left($2, 2000))
    on conflict (what) do update set times = a.times + 1, last_at = now(), words = excluded.words;
$$;

revoke execute on function public.sync_ticket(uuid, uuid), public.sync_write(uuid, uuid, bigint, jsonb),
  public.payments_state(), public.raise_alert(text, text), private.since_now() from public, anon, authenticated;
grant execute on function public.sync_ticket(uuid, uuid), public.sync_write(uuid, uuid, bigint, jsonb),
  public.payments_state(), public.raise_alert(text, text) to service_role;
