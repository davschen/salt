-- Payments that can't go wrong, 3: refunds and disputes (docs/going-live.md).

-- One row for each payment that went back, whole or in part: what the creator gave back of it. `settled` false:
-- their part didn't come back yet, and the nightly run tries again.
create table private.money_back (
  charge text primary key,
  creator_id uuid references public.profiles (id) on delete set null,
  -- What the creator is without now, in cents, after Salt's fee came back to them.
  cents int not null default 0,
  disputed boolean not null default false,
  -- After a dispute is won, the creator's part is sent again, once.
  again text,
  settled boolean not null default false,
  at timestamptz not null default now()
);
alter table private.money_back enable row level security;
create index money_back_creator on private.money_back (creator_id, at);
create index money_back_open on private.money_back (at) where not settled;

create function public.keep_money_back(row_ jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into private.money_back as m (charge, creator_id, cents, disputed, again, settled)
    values (row_ ->> 'charge',
      (select b.profile_id from public.billing b where b.stripe_account_id = row_ ->> 'account'),
      (row_ ->> 'cents')::int, (row_ ->> 'disputed')::boolean, row_ ->> 'again', (row_ ->> 'settled')::boolean)
    on conflict (charge) do update set cents = excluded.cents, settled = excluded.settled,
      disputed = m.disputed or excluded.disputed, again = coalesce(m.again, excluded.again);
$$;
create function public.sent_again(of_charge text) returns text
language sql stable security definer set search_path = '' as $$ select again from private.money_back where charge = of_charge $$;
create function public.unsettled() returns setof text
language sql stable security definer set search_path = '' as $$ select charge from private.money_back where not settled order by at limit 200 $$;

-- After a dispute this fan can't subscribe to this creator again. The planner takes the row out to allow it.
create table private.barred (
  fan_id uuid not null references public.profiles (id) on delete cascade,
  creator_id uuid not null references public.profiles (id) on delete cascade,
  why text not null,
  at timestamptz not null default now(),
  primary key (fan_id, creator_id)
);
alter table private.barred enable row level security;
create function public.bar(fan uuid, creator uuid, why text) returns void
language sql security definer set search_path = '' as $$
  insert into private.barred (fan_id, creator_id, why) select fan, creator, why
    where exists (select 1 from public.profiles where id = fan) and exists (select 1 from public.profiles where id = creator)
    on conflict do nothing;
$$;
create function public.is_barred(fan uuid, creator uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.barred where fan_id = fan and creator_id = creator);
$$;

-- A refund, asked for in the database by whoever runs Salt: select private.refund('pi_…', 'why');
-- or a part of it, in cents: select private.refund('pi_…', 'why', 300);
-- The answer comes a few seconds later: select * from private.refunds order by asked_at desc;
-- Asked twice for the same, it's done once.
create table private.refunds (
  id bigint primary key generated always as identity,
  payment text not null check (payment ~ '^pi_[A-Za-z0-9]+$'),
  why text not null check (char_length(why) between 1 and 200),
  -- None: all of it.
  cents int check (cents > 0),
  asked_at timestamptz not null default now(),
  tries int not null default 0,
  done_at timestamptz,
  -- Who got what, in cents: {"fan": 700, "creator": -575, "salt": -125}. Stripe's own fees stay with Stripe.
  answer jsonb
);
create unique index refunds_once on private.refunds (payment, coalesce(cents, 0), why);
alter table private.refunds enable row level security;
create function private.refund(payment text, why text, cents int default null) returns text
language plpgsql security definer set search_path = '' as $$
declare was private.refunds;
begin
  insert into private.refunds (payment, why, cents) values ($1, $2, $3) on conflict do nothing;
  select * into was from private.refunds r where r.payment = $1 and r.why = $2 and coalesce(r.cents, 0) = coalesce($3, 0);
  if was.done_at is not null then return 'Done before: ' || was.answer::text; end if;
  perform net.http_post(url := 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/money', body := '{}'::jsonb);
  return 'Asked. In a few seconds: select * from private.refunds where id = ' || was.id;
end $$;
revoke execute on function private.refund(text, text, int) from public;
-- What's waiting; each is given out once every ten minutes, so two runs at once don't both do it.
create function public.next_refunds() returns table (id bigint, payment text, why text, cents int)
language sql security definer set search_path = '' as $$
  update private.refunds r set tries = r.tries + 1, asked_at = case when r.tries = 0 then r.asked_at else now() end
    where r.id in (select w.id from private.refunds w where w.done_at is null and w.tries < 20
      and (w.tries = 0 or w.asked_at < now() - interval '10 minutes') order by w.id limit 50 for update skip locked)
  returning r.id, r.payment, r.why, r.cents;
$$;
create function public.refund_done(which bigint, said jsonb, done boolean) returns void
language sql security definer set search_path = '' as $$
  update private.refunds set answer = said, done_at = case when done then now() end where id = which;
$$;

do $$ declare f text; begin
  foreach f in array array['keep_money_back(jsonb)', 'sent_again(text)', 'unsettled()', 'bar(uuid, uuid, text)',
    'is_barred(uuid, uuid)', 'next_refunds()', 'refund_done(bigint, jsonb, boolean)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- As before, and what went back.
create or replace function public.my_growth(since timestamptz)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'joined', (select count(*) from private.joins j where j.creator_id = (select auth.uid()) and j.joined_at >= since),
    'cancelled', (select count(*) from private.joins j where j.creator_id = (select auth.uid()) and j.cancelled_at >= since),
    'paying', coalesce((
      select jsonb_agg(jsonb_build_object('plan', t.plan, 'cents', t.cents, 'people', t.people) order by t.plan, t.cents)
      from (
        select s.plan, coalesce(s.price_cents, p.price_cents) as cents, count(*) as people
        from public.subscriptions s join public.profiles p on p.id = s.creator_id
        where s.creator_id = (select auth.uid()) and coalesce(s.status, 'active') = 'active'
        group by 1, 2
      ) t), '[]'),
    -- Money that went back, newest first: what left the creator, in cents.
    'back', coalesce((
      select jsonb_agg(jsonb_build_object('at', b.at, 'cents', b.cents, 'disputed', b.disputed) order by b.at desc)
      from private.money_back b where b.creator_id = (select auth.uid()) and b.at >= since and b.cents > 0), '[]'),
    'recipes', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'joined', t.joined) order by t.joined desc, t.last_ desc)
      from (
        select r.id, r.title, count(*) as joined, max(j.joined_at) as last_
        from private.joins j join public.recipes r on r.id = j.recipe_id
        where j.creator_id = (select auth.uid()) and j.joined_at >= since
        group by r.id order by joined desc, last_ desc limit 5
      ) t), '[]'))
$$;
