-- Notifications, replies to comments, and the list of what was taken down.

-- Taken down ------------------------------------------------------------------------------
create or replace function public.open_reports() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception 'Only salt can see reports' using errcode = '42501'; end if;
  return private.gathered_reports(false);
end $$;

-- Reports gathered by what they're about, newest first: the open ones, or those of what's down.
create function private.gathered_reports(down boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(t) order by coalesce(t."settledAt", t.at) desc), '[]') from (
    select
      case when r.recipe_id is not null then 'recipe' when r.comment_id is not null then 'comment' else 'person' end as kind,
      coalesce(r.recipe_id, r.comment_id, r.person_id) as id,
      coalesce(max(re.title), max(c.text), max(p.name)) as title,
      jsonb_build_object('id', max(p.id::text), 'name', max(p.name)) as by,
      coalesce(r.recipe_id::text, max(c.recipe_id::text)) as "recipeId",
      max(r.created_at) as at,
      case when down then max(coalesce(re.taken_down_at, c.taken_down_at, p.suspended_at)) end as "settledAt",
      jsonb_agg(jsonb_build_object('reason', r.reason, 'by', who.name, 'note', r.note, 'at', r.created_at)
        order by r.created_at desc) as reports
    from public.reports r
    join public.profiles who on who.id = r.reporter_id
    left join public.recipes re on re.id = r.recipe_id
    left join public.comments c on c.id = r.comment_id
    join public.profiles p on p.id = coalesce(r.person_id, re.creator_id, c.user_id)
    where case when down
      then r.settled_at is not null and case
        when r.recipe_id is not null then re.taken_down_at is not null
        when r.comment_id is not null then c.taken_down_at is not null
        else p.suspended_at is not null end
      else r.settled_at is null end
    group by r.recipe_id, r.comment_id, r.person_id
  ) t
$$;
revoke execute on function private.gathered_reports(boolean) from public;

create function public.taken_down() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception 'Only salt can see reports' using errcode = '42501'; end if;
  return private.gathered_reports(true);
end $$;
revoke execute on function public.taken_down from public, anon;
grant execute on function public.taken_down to authenticated;

-- As before, and restore: visible again, its reports staying closed.
create or replace function public.settle_report(kind text, target uuid, action text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  last_ timestamptz;
  why text;
begin
  if not private.is_owner() then raise exception 'Only salt can do that' using errcode = '42501'; end if;
  if kind not in ('recipe', 'comment', 'person') or action not in ('keep', 'takeDown', 'undo', 'restore') then
    raise exception 'Unknown action';
  end if;
  if kind = 'person' and action = 'takeDown' and exists (select 1 from private.owners o where o.id = target) then
    raise exception 'That’s you';
  end if;
  if action = 'undo' then
    select max(r.settled_at) into last_ from public.reports r
      where coalesce(r.recipe_id, r.comment_id, r.person_id) = target;
    update public.reports r set settled_at = null
      where coalesce(r.recipe_id, r.comment_id, r.person_id) = target and r.settled_at = last_;
  elsif action <> 'restore' then
    -- The reason most people gave.
    select mode() within group (order by r.reason) into why from public.reports r
      where coalesce(r.recipe_id, r.comment_id, r.person_id) = target and r.settled_at is null;
    update public.reports r set settled_at = now()
      where coalesce(r.recipe_id, r.comment_id, r.person_id) = target and r.settled_at is null;
  end if;
  if action = 'keep' then return; end if;
  if kind = 'recipe' then
    update public.recipes set
      taken_down_at = case when action = 'takeDown' then now() end,
      taken_down_reason = case when action = 'takeDown' then coalesce(why, '') end
      where id = target;
  elsif kind = 'comment' then
    update public.comments set taken_down_at = case when action = 'takeDown' then now() end where id = target;
  else
    update public.profiles set suspended_at = case when action = 'takeDown' then now() end where id = target;
  end if;
end $$;

-- Replies -----------------------------------------------------------------------------------
-- One level: a reply to a reply answers the same comment. `answers`: the person replied to.
alter table public.comments
  add column reply_to uuid references public.comments (id) on delete set null,
  add column answers uuid references public.profiles (id) on delete set null;
create index comments_reply_to on public.comments (reply_to);
create function private.place_reply() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  parent public.comments;
begin
  new.answers := null;
  if new.reply_to is null then return new; end if;
  select * into parent from public.comments where id = new.reply_to and recipe_id = new.recipe_id;
  if parent.id is null then raise exception 'That comment is gone'; end if;
  new.answers := parent.user_id;
  new.reply_to := coalesce(parent.reply_to, parent.id);
  return new;
end $$;
create trigger place_reply before insert on public.comments
  for each row execute function private.place_reply();

-- News --------------------------------------------------------------------------------------
create type public.news_kind as enum ('recipe', 'reply', 'subscriber', 'payout');
create table public.news (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.profiles (id) on delete cascade,
  kind public.news_kind not null,
  at timestamptz not null default now(),
  -- Who it's about: the recipe's creator, who replied, who subscribed.
  actor_id uuid references public.profiles (id) on delete cascade,
  recipe_id uuid references public.recipes (id) on delete cascade,
  comment_id uuid unique references public.comments (id) on delete cascade,
  payout_id text unique,
  amount_cents int,
  -- When the phones were told.
  sent_at timestamptz
);
create index news_person on public.news (person_id, at desc);
create index news_unsent on public.news (at) where sent_at is null;
create unique index news_recipe_once on public.news (person_id, recipe_id) where kind = 'recipe';
create unique index news_subscriber_once on public.news (person_id, actor_id) where kind = 'subscriber';
alter table public.news enable row level security;

create table public.news_seen (
  person_id uuid primary key references public.profiles (id) on delete cascade,
  seen_at timestamptz not null default now()
);
alter table public.news_seen enable row level security;

create table public.news_off (
  person_id uuid not null references public.profiles (id) on delete cascade,
  kind public.news_kind not null,
  primary key (person_id, kind)
);
create table public.news_quiet (
  person_id uuid not null references public.profiles (id) on delete cascade,
  creator_id uuid not null references public.profiles (id) on delete cascade,
  primary key (person_id, creator_id)
);
alter table public.news_off enable row level security;
alter table public.news_quiet enable row level security;
create policy "what you turned off" on public.news_off for all to authenticated
  using (person_id = (select auth.uid())) with check (person_id = (select auth.uid()));
create policy "who you turned off" on public.news_quiet for all to authenticated
  using (person_id = (select auth.uid())) with check (person_id = (select auth.uid()));
grant select, insert, delete on public.news_off, public.news_quiet to authenticated;

-- One a phone. It goes with whoever signed in there last.
create table public.push_tokens (
  token text primary key check (token like 'ExponentPushToken[%]' or token like 'ExpoPushToken[%]'),
  person_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null default now()
);
create index push_tokens_person on public.push_tokens (person_id);
alter table public.push_tokens enable row level security;
grant select, insert, update, delete on public.news, public.news_seen, public.news_off,
  public.news_quiet, public.push_tokens to service_role;

create function public.save_push_token(token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  insert into public.push_tokens as t (token, person_id) values (save_push_token.token, auth.uid())
    on conflict on constraint push_tokens_pkey do update set person_id = excluded.person_id, at = now();
end $$;
create function public.forget_push_token(token text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_tokens t where t.token = forget_push_token.token and t.person_id = auth.uid()
$$;

-- Whether its reader wants this and may see it: not turned off, nobody blocked or suspended,
-- nothing taken down.
create function private.wanted(n public.news) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.news_off o where o.person_id = n.person_id and o.kind = n.kind)
    and (n.actor_id is null or (
      not exists (select 1 from public.news_quiet q where q.person_id = n.person_id and q.creator_id = n.actor_id)
      and not exists (select 1 from public.blocks b
        where (b.blocker_id, b.blocked_id) in ((n.person_id, n.actor_id), (n.actor_id, n.person_id)))
      and exists (select 1 from public.profiles p where p.id = n.actor_id and p.suspended_at is null)))
    and (n.recipe_id is null or exists (
      select 1 from public.recipes r join public.profiles p on p.id = r.creator_id
      where r.id = n.recipe_id and (r.creator_id = n.person_id or (r.taken_down_at is null and p.suspended_at is null))))
    and (n.comment_id is null or exists (
      select 1 from public.comments c where c.id = n.comment_id and c.taken_down_at is null))
$$;
revoke execute on function private.wanted(public.news) from public;

-- Your news, newest first, before a moment. A day's new subscribers come as one.
create function public.my_news(before timestamptz default null, most int default 20) returns jsonb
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
      'commentId', i.comment_id, 'text', c.text, 'amount', i.amount_cents / 100.0) as item
    from items i
    left join public.profiles p on p.id = i.actor_id
    left join public.recipes r on r.id = i.recipe_id
    left join public.comments c on c.id = i.comment_id
    where before is null or i.at < before
    order by i.at desc
    limit least(greatest(most, 1), 50)
  ) t
$$;
create function public.has_news() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.news n
    where n.person_id = auth.uid()
      and n.at > coalesce((select seen_at from public.news_seen where person_id = auth.uid()), '-infinity')
      and private.wanted(n))
$$;
create function public.mark_news_seen() returns void
language sql security definer set search_path = '' as $$
  insert into public.news_seen (person_id) select auth.uid() where auth.uid() is not null
    on conflict (person_id) do update set seen_at = now()
$$;
revoke execute on function public.save_push_token, public.forget_push_token, public.my_news,
  public.has_news, public.mark_news_seen from public, anon;
grant execute on function public.save_push_token, public.forget_push_token, public.my_news,
  public.has_news, public.mark_news_seen to authenticated;

-- Where it comes from.
alter table public.recipes add column announced_at timestamptz;
update public.recipes set announced_at = now();
-- Once a recipe's video can be watched (the `video` function calls this): once, never for an edit.
create function public.announce_recipe(recipe uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  maker uuid;
begin
  update public.recipes r set announced_at = now()
    where r.id = recipe and r.announced_at is null and r.taken_down_at is null
    returning r.creator_id into maker;
  if maker is null then return; end if;
  insert into public.news (person_id, kind, actor_id, recipe_id)
    select who, 'recipe', maker, recipe from (
      select follower_id as who from public.follows where creator_id = maker
      union select fan_id from public.subscriptions where creator_id = maker
    ) fans where who <> maker
    on conflict do nothing;
end $$;
revoke execute on function public.announce_recipe(uuid) from public, anon, authenticated;
grant execute on function public.announce_recipe(uuid) to service_role;

create function private.reply_news() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.answers is not null and new.answers <> new.user_id then
    insert into public.news (person_id, kind, actor_id, recipe_id, comment_id)
      values (new.answers, 'reply', new.user_id, new.recipe_id, new.id);
  end if;
  return null;
end $$;
create trigger reply_news after insert on public.comments
  for each row execute function private.reply_news();

create function private.subscriber_news() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.news (person_id, kind, actor_id) values (new.creator_id, 'subscriber', new.fan_id)
    on conflict do nothing;
  return null;
end $$;
create trigger subscriber_news after insert on public.subscriptions
  for each row execute function private.subscriber_news();

-- Telling the phones: the `push` function takes what's unsent, each once.
create function public.claim_news() returns jsonb
language sql security definer set search_path = '' as $$
  with taken as (
    update public.news n set sent_at = now()
    where n.id in (
      select id from public.news where sent_at is null order by at limit 1000 for update skip locked)
    returning n.*
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'person', t.person_id, 'kind', t.kind, 'name', p.name, 'title', r.title, 'recipeId', t.recipe_id,
    'commentId', t.comment_id, 'text', c.text, 'amount', t.amount_cents / 100.0,
    'tokens', (select jsonb_agg(token) from public.push_tokens k where k.person_id = t.person_id)
  ) order by t.at), '[]')
  from taken t
  left join public.profiles p on p.id = t.actor_id
  left join public.recipes r on r.id = t.recipe_id
  left join public.comments c on c.id = t.comment_id
  where t.at > now() - interval '1 day' and private.wanted(t)
$$;
revoke execute on function public.claim_news() from public, anon, authenticated;
grant execute on function public.claim_news() to service_role;

create function private.push_news() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(url := 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/push', body := '{}'::jsonb);
  return null;
end $$;
create trigger push_news after insert on public.news
  for each statement execute function private.push_news();
-- Payouts that have left, looked up every hour; and anything that wasn't sent.
select cron.schedule(
  'push-hourly',
  '23 * * * *',
  $$select net.http_post(url := 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/push', body := '{"payouts": true}'::jsonb)$$
);

create or replace function public.my_safety() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'owner', private.is_owner(),
    'suspended', private.suspended(),
    'blocked', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by b.created_at desc)
      from public.blocks b join public.profiles p on p.id = b.blocked_id
      where b.blocker_id = (select auth.uid())), '[]'),
    'newsOff', coalesce((select jsonb_agg(kind) from public.news_off where person_id = (select auth.uid())), '[]'),
    'quiet', coalesce((select jsonb_agg(creator_id) from public.news_quiet where person_id = (select auth.uid())), '[]'))
$$;
