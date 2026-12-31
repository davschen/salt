-- What each subscriber pays a period, in cents: people keep the price they joined at. Null for samples
-- and rows from before: the creator's price today.
alter table public.subscriptions add column price_cents int check (price_cents > 0);

-- my_growth also says who pays what now, so Earnings can work out what reaches the creator after
-- the fees, which are bigger on a small price. Someone in a free trial pays nothing yet.
create or replace function public.my_growth(since timestamptz)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'joined', (select count(*) from private.joins j where j.creator_id = (select auth.uid()) and j.joined_at >= since),
    'cancelled', (select count(*) from private.joins j where j.creator_id = (select auth.uid()) and j.cancelled_at >= since),
    'paying', coalesce((
      select jsonb_agg(jsonb_build_object('plan', t.plan, 'cents', t.cents, 'people', t.people) order by t.plan, t.cents)
      from (
        select s.plan, coalesce(s.price_cents, p.price_cents * case s.plan when 'year' then 8 else 1 end) as cents, count(*) as people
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
