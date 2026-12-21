-- Creator price editor and free trials (creator tools, task 1).
-- A creator can offer a 7- or 14-day free trial to new subscribers.
alter table public.profiles
  add column trial_days int not null default 0 check (trial_days in (0, 7, 14));
grant update (trial_days) on public.profiles to authenticated;

-- Everyone who has ever subscribed to a creator (rows outlive the subscription), so a fan gets
-- a creator's free trial once at most. Written by the server only; fans read their own.
create table public.past_subscriptions (
  fan_id uuid not null references public.profiles (id) on delete cascade,
  creator_id uuid not null references public.profiles (id) on delete cascade,
  first_at timestamptz not null default now(),
  primary key (fan_id, creator_id)
);
alter table public.past_subscriptions enable row level security;
create policy "fans read their own" on public.past_subscriptions
  for select to authenticated using (fan_id = (select auth.uid()));
grant select on public.past_subscriptions to authenticated;

-- Today's subscriptions count as past ones.
insert into public.past_subscriptions (fan_id, creator_id, first_at)
select fan_id, creator_id, started_at from public.subscriptions
on conflict do nothing;
