-- Subscriptions are by the month only (owner, 2026-12-26). A year paid the creator at once, and salt would have owed
-- the rest if they left. Nobody ever paid for one: these are samples. Substack's lists may still say "yearly".
update public.subscriptions set plan = 'month' where sample;
alter table public.subscriptions drop constraint subscriptions_plan_check;
alter table public.subscriptions add constraint subscriptions_plan_check check (plan = 'month');
alter table public.billing drop column stripe_price_year;

-- As before, without the year.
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
    'recipes', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'joined', t.joined) order by t.joined desc, t.last_ desc)
      from (
        select r.id, r.title, count(*) as joined, max(j.joined_at) as last_
        from private.joins j join public.recipes r on r.id = j.recipe_id
        where j.creator_id = (select auth.uid()) and j.joined_at >= since
        group by r.id order by joined desc, last_ desc limit 5
      ) t), '[]'))
$$;
