-- Where a creator's subscribers came from, and how many left. One row each time someone subscribes,
-- kept by the database itself, so every way in and out counts (Stripe, blocking, deleting an account).
alter table public.subscriptions add column from_recipe uuid;
create table private.joins (
  id bigint primary key generated always as identity,
  creator_id uuid not null references public.profiles (id) on delete cascade,
  -- Who, only until it ends: after that it's a number, not a person.
  fan_id uuid,
  recipe_id uuid references public.recipes (id) on delete set null,
  joined_at timestamptz not null default now(),
  -- When they cancelled, which can be before what's paid runs out.
  cancelled_at timestamptz
);
alter table private.joins enable row level security;
create index joins_creator on private.joins (creator_id, joined_at);
create unique index joins_open on private.joins (creator_id, fan_id);

create function private.keep_joins() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into private.joins (creator_id, fan_id, recipe_id, joined_at, cancelled_at)
      values (new.creator_id, new.fan_id,
        -- Only a recipe of theirs that's still there.
        (select r.id from public.recipes r where r.id = new.from_recipe and r.creator_id = new.creator_id),
        new.started_at, case when new.cancel_at_period_end then now() end)
      on conflict do nothing;
  elsif tg_op = 'UPDATE' then
    update private.joins j set cancelled_at = case when new.cancel_at_period_end then now() end
      where j.creator_id = new.creator_id and j.fan_id = new.fan_id;
  else
    update private.joins j set fan_id = null, cancelled_at = coalesce(j.cancelled_at, now())
      where j.creator_id = old.creator_id and j.fan_id = old.fan_id;
  end if;
  return null;
end $$;
create trigger subscription_joins after insert or delete on public.subscriptions
  for each row execute function private.keep_joins();
create trigger subscription_cancels after update of cancel_at_period_end on public.subscriptions
  for each row when (old.cancel_at_period_end is distinct from new.cancel_at_period_end)
  execute function private.keep_joins();
insert into private.joins (creator_id, fan_id, joined_at, cancelled_at)
  select creator_id, fan_id, started_at, case when cancel_at_period_end then now() end from public.subscriptions;

-- Yours since then: how many subscribed, how many cancelled, and the five recipes that brought the most.
create function public.my_growth(since timestamptz) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'joined', (select count(*) from private.joins j where j.creator_id = (select auth.uid()) and j.joined_at >= since),
    'cancelled', (select count(*) from private.joins j where j.creator_id = (select auth.uid()) and j.cancelled_at >= since),
    'recipes', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'joined', t.joined) order by t.joined desc, t.last_ desc)
      from (
        select r.id, r.title, count(*) as joined, max(j.joined_at) as last_
        from private.joins j join public.recipes r on r.id = j.recipe_id
        where j.creator_id = (select auth.uid()) and j.joined_at >= since
        group by r.id order by joined desc, last_ desc limit 5
      ) t), '[]'))
$$;
revoke execute on function public.my_growth(timestamptz) from public, anon;
grant execute on function public.my_growth(timestamptz) to authenticated;
