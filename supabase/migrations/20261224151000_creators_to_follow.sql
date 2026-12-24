-- Who to follow, for Search before you type. Salt's own picks first, by number (set by hand, in SQL),
-- then whoever posted last. Someone without a recipe others can watch isn't in it, nor are you.
alter table public.profiles add column pick int;
create function public.creators_to_follow() returns table (id uuid, recipes bigint)
-- As the caller: the rules on recipes and profiles leave out who's blocked, suspended or taken down.
language sql stable security invoker set search_path = '' as $$
  select p.id, count(*) as recipes
  from public.profiles p join public.recipes r on r.creator_id = p.id
  where r.video_ready_at is not null and r.taken_down_at is null
    and p.id is distinct from (select auth.uid())
  group by p.id
  order by p.pick nulls last, max(r.posted_at) desc, p.id
  limit 50
$$;
revoke execute on function public.creators_to_follow() from public;
grant execute on function public.creators_to_follow() to anon, authenticated;
