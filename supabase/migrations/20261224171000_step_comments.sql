-- Comments on a step. A comment keeps a moment of the video, never a step's number: its step is whichever one
-- has that moment now. On a paid recipe only who can watch it writes on a step, and what its creator answers
-- is for subscribers: others learn that there's an answer, and its words never leave the database.
alter table public.comments add column at real check (at >= 0);

create or replace function private.place_reply() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  parent public.comments;
begin
  new.answers := null;
  if new.at is not null then
    new.at := least(new.at, (select r.duration from public.recipes r where r.id = new.recipe_id));
  end if;
  if new.reply_to is null then return new; end if;
  select * into parent from public.comments where id = new.reply_to and recipe_id = new.recipe_id;
  if parent.id is null then raise exception 'That comment is gone'; end if;
  new.answers := parent.user_id;
  new.reply_to := coalesce(parent.reply_to, parent.id);
  -- A reply goes with what it answers.
  new.at := parent.at;
  return new;
end $$;
-- (Checked after that, so on what the reply answers.)
create policy "on a step of a paid recipe, only who can watch it" on public.comments as restrictive
  for insert to authenticated with check (at is null or private.can_watch(recipe_id));

-- The number of the step a moment is in, as you read it. Null: the intro, or no moment.
create function private.step_at(recipe uuid, moment real) returns int
language sql stable security definer set search_path = '' as $$
  select case when r.intro and exists (select 1 from public.chapters o where o.recipe_id = r.id and o.position > 0)
    then nullif(c.position, 0) else c.position + 1 end
  from public.recipes r join public.chapters c on c.recipe_id = r.id
  where r.id = recipe and c.start <= moment + 0.01
  order by c.position desc limit 1
$$;

-- What a creator answers on their paid recipe is for them and who subscribes (or is linked to them).
create function private.comment_locked(c public.comments, reader uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select c.reply_to is not null and exists (
    select 1 from public.recipes r
    where r.id = c.recipe_id and r.access <> 'free' and c.user_id = r.creator_id
      and r.creator_id is distinct from reader
      and not exists (
        select 1 from public.subscriptions s where s.creator_id = r.creator_id and s.fan_id = reader)
      and not exists (
        select 1 from auth.users u join public.linked_memberships m on m.email = lower(u.email)
        where u.id = reader and u.email_confirmed_at is not null
          and m.creator_id = r.creator_id and m.expires_at > now()))
$$;
-- What the caller may read of a comment they can see; null when it's locked.
create function private.comment_text(comment uuid) returns text
language sql stable security definer set search_path = '' as $$
  select c.text from public.comments c
  where c.id = comment and not private.comment_locked(c, (select auth.uid()))
$$;
revoke execute on function private.step_at(uuid, real), private.comment_locked(public.comments, uuid),
  private.comment_text(uuid) from public;
grant execute on function private.step_at(uuid, real), private.comment_text(uuid) to anon, authenticated;

-- The words come from `comments_on` alone.
revoke select on public.comments from anon, authenticated;
grant select (id, recipe_id, user_id, created_at, reply_to, answers, at) on public.comments to anon, authenticated;
-- A recipe's comments, oldest first, each with its step. As the caller, so who's blocked, suspended or
-- taken down is left out.
create function public.comments_on(recipe uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'userId', c.user_id, 'name', p.name, 'photo', p.photo_url, 'at', c.created_at,
    'replyTo', c.reply_to, 'moment', c.at, 'step', private.step_at(c.recipe_id, c.at),
    'text', private.comment_text(c.id)) order by c.created_at, c.id), '[]')
  from public.comments c join public.profiles p on p.id = c.user_id
  where c.recipe_id = recipe
$$;
revoke execute on function public.comments_on(uuid) from public;
grant execute on function public.comments_on(uuid) to anon, authenticated;

-- Whoever is answered hears of it; what answers nobody is news for the recipe's creator.
create or replace function private.reply_news() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  maker uuid := (select r.creator_id from public.recipes r where r.id = new.recipe_id);
begin
  if new.answers is not null then
    if new.answers <> new.user_id then
      insert into public.news (person_id, kind, actor_id, recipe_id, comment_id)
        values (new.answers, 'reply', new.user_id, new.recipe_id, new.id);
    end if;
  elsif new.reply_to is null and maker <> new.user_id then
    insert into public.news (person_id, kind, actor_id, recipe_id, comment_id)
      values (maker, 'comment', new.user_id, new.recipe_id, new.id);
  end if;
  return null;
end $$;

create or replace function public.my_news(before timestamptz default null, most int default 20) returns jsonb
language sql stable security definer set search_path = '' as $$
  with mine as (
    select n.* from public.news n where n.person_id = auth.uid() and private.wanted(n)
  ), items as (
    select distinct on (case when kind = 'subscriber' then at::date::text else id::text end)
      mine.*,
      case when kind = 'subscriber' then count(*) over (partition by kind, at::date) - 1 else 0 end as others
    from mine
    order by case when kind = 'subscriber' then at::date::text else id::text end, at desc
  )
  select coalesce(jsonb_agg(t.item order by t.at desc), '[]') from (
    select i.at, jsonb_build_object(
      'id', i.id, 'kind', i.kind, 'at', i.at, 'others', i.others,
      'isNew', i.at > coalesce((select seen_at from public.news_seen where person_id = auth.uid()), '-infinity'),
      'person', case when p.id is not null then jsonb_build_object('id', p.id, 'name', p.name, 'photo', p.photo_url) end,
      'recipe', case when r.id is not null then jsonb_build_object('id', r.id, 'title', r.title) end,
      'commentId', i.comment_id, 'step', private.step_at(c.recipe_id, c.at),
      'text', case when not private.comment_locked(c, auth.uid()) then c.text end, 'amount', i.amount_cents / 100.0) as item
    from items i
    left join public.profiles p on p.id = i.actor_id
    left join public.recipes r on r.id = i.recipe_id
    left join public.comments c on c.id = i.comment_id
    where before is null or i.at < before
    order by i.at desc
    limit least(greatest(most, 1), 50)
  ) t
$$;

create or replace function public.claim_news() returns jsonb
language sql security definer set search_path = '' as $$
  with taken as (
    update public.news n set sent_at = now()
    where n.id in (
      select id from public.news where sent_at is null order by at limit 1000 for update skip locked)
    returning n.*
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'person', t.person_id, 'kind', t.kind, 'name', p.name, 'title', r.title, 'recipeId', t.recipe_id,
    'commentId', t.comment_id, 'step', private.step_at(c.recipe_id, c.at),
    'text', case when not private.comment_locked(c, t.person_id) then c.text end, 'amount', t.amount_cents / 100.0,
    'tokens', (select jsonb_agg(token) from public.push_tokens k where k.person_id = t.person_id)
  ) order by t.at), '[]')
  from taken t
  left join public.profiles p on p.id = t.actor_id
  left join public.recipes r on r.id = t.recipe_id
  left join public.comments c on c.id = t.comment_id
  where t.at > now() - interval '1 day' and private.wanted(t)
$$;
