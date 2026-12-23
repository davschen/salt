-- Reporting, blocking and taking down (Apple asks for all three where people post). Decided here,
-- not in the app: once you've blocked someone neither of you sees the other's recipes, comments
-- or page; what salt took down only its creator sees; and only salt's owner sees reports.
-- Nothing is ever deleted, so all of it can be undone.

-- Who runs salt. No app user can read or change this.
create table private.owners (id uuid primary key references public.profiles (id) on delete cascade);
insert into private.owners
  select id from public.profiles where name = 'David Chen' and not demo order by created_at limit 1;
create function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.owners where id = (select auth.uid()))
$$;

-- Written by the `safety` function alone, which first cancels what either pays the other.
create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked on public.blocks (blocked_id);
alter table public.blocks enable row level security;
create policy "you unblock" on public.blocks for delete to authenticated
  using (blocker_id = (select auth.uid()));
create policy "you see who you blocked, not who blocked you" on public.blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
grant select, delete on public.blocks to authenticated;
grant select, insert, update, delete on public.blocks to service_role;

alter table public.profiles add column suspended_at timestamptz;
alter table public.recipes add column taken_down_at timestamptz, add column taken_down_reason text;
alter table public.comments add column taken_down_at timestamptz;
create index profiles_suspended on public.profiles (id) where suspended_at is not null;

-- Everyone you don't see: blocked by either of you, or suspended.
create function private.hidden_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select blocked_id from public.blocks where blocker_id = (select auth.uid())
  union
  select blocker_id from public.blocks where blocked_id = (select auth.uid())
  union
  select id from public.profiles
    where suspended_at is not null and id is distinct from (select auth.uid())
$$;
create function private.suspended() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and suspended_at is not null)
$$;
revoke execute on function private.is_owner(), private.hidden_ids(), private.suspended() from public;
grant execute on function private.is_owner(), private.hidden_ids(), private.suspended()
  to anon, authenticated;

create or replace function private.can_watch(recipe uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.recipes r
    where r.id = recipe
      and (
        r.creator_id = (select auth.uid())
        or (
          r.taken_down_at is null
          and r.creator_id not in (select private.hidden_ids())
          and (
            r.access = 'free'
            or exists (
              select 1 from public.subscriptions s
              where s.creator_id = r.creator_id and s.fan_id = (select auth.uid())
            )
            or private.linked_to(r.creator_id)
          )
        )
      )
  )
$$;

drop policy "profiles are public" on public.profiles;
create policy "profiles are public, unless hidden" on public.profiles for select
  using (id <> all (array(select private.hidden_ids())));
drop policy "recipe overviews are public" on public.recipes;
create policy "recipe overviews are public, unless hidden" on public.recipes for select
  using (
    creator_id = (select auth.uid())
    or (taken_down_at is null and creator_id <> all (array(select private.hidden_ids())))
  );
-- (An intro's rule reads recipes as you, so it hides with its recipe.)
drop policy "comments are public" on public.comments;
create policy "comments are public, unless hidden" on public.comments for select
  using (
    (user_id = (select auth.uid())
      or (taken_down_at is null and user_id <> all (array(select private.hidden_ids()))))
    and exists (select 1 from public.recipes r where r.id = recipe_id)
  );
drop policy "who cooked it is public" on public.cooks;
create policy "who cooked it is public, unless hidden" on public.cooks for select
  using (user_id <> all (array(select private.hidden_ids())));

-- Suspended, you can't post; and nobody posts on what they can't see.
create policy "not while suspended" on public.recipes as restrictive for insert to authenticated
  with check (not private.suspended());
create policy "not while suspended, only on what you see" on public.comments as restrictive
  for insert to authenticated
  with check (
    not private.suspended() and exists (select 1 from public.recipes r where r.id = recipe_id));
create policy "not while suspended, only on what you see" on public.cooks as restrictive
  for insert to authenticated
  with check (
    not private.suspended() and exists (select 1 from public.recipes r where r.id = recipe_id));

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  recipe_id uuid references public.recipes (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  person_id uuid references public.profiles (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 80),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  -- When the owner dealt with it; all of one thing's reports together.
  settled_at timestamptz,
  check (num_nonnulls(recipe_id, comment_id, person_id) = 1),
  unique nulls not distinct (reporter_id, recipe_id, comment_id, person_id)
);
create index reports_recipe on public.reports (recipe_id);
create index reports_comment on public.reports (comment_id);
create index reports_person on public.reports (person_id);
alter table public.reports enable row level security;
grant select, insert, update, delete on public.reports to service_role;

-- Reports a recipe, comment or person. Reporting it again changes your report. Whoever it's about
-- isn't told.
create function public.send_report(kind text, target uuid, reason text, note text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  there boolean;
begin
  if me is null then raise exception 'Sign in first'; end if;
  if (select count(*) from public.reports r
      where r.reporter_id = me and r.created_at > now() - interval '1 day') >= 50 then
    raise exception 'That’s a lot of reports for one day. Try again tomorrow.';
  end if;
  there := case kind
    when 'recipe' then exists (select 1 from public.recipes where id = target)
    when 'comment' then exists (select 1 from public.comments where id = target)
    when 'person' then target <> me and exists (select 1 from public.profiles where id = target)
    else false end;
  if not there then
    raise exception 'There’s nothing there to report';
  end if;
  insert into public.reports as r (reporter_id, recipe_id, comment_id, person_id, reason, note)
  values (
    me,
    case when kind = 'recipe' then target end,
    case when kind = 'comment' then target end,
    case when kind = 'person' then target end,
    send_report.reason, trim(send_report.note))
  on conflict (reporter_id, recipe_id, comment_id, person_id) do update
    set reason = excluded.reason, note = excluded.note, created_at = now(), settled_at = null;
end $$;

-- What's reported and not dealt with, for the owner: one entry a thing, newest first.
create function public.open_reports() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception 'Only salt can see reports' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(t) order by t.at desc) from (
      select
        case when r.recipe_id is not null then 'recipe' when r.comment_id is not null then 'comment' else 'person' end as kind,
        coalesce(r.recipe_id, r.comment_id, r.person_id) as id,
        coalesce(max(re.title), max(c.text), max(p.name)) as title,
        jsonb_build_object('id', max(p.id::text), 'name', max(p.name)) as by,
        coalesce(r.recipe_id::text, max(c.recipe_id::text)) as "recipeId",
        max(r.created_at) as at,
        jsonb_agg(jsonb_build_object('reason', r.reason, 'by', who.name, 'note', r.note, 'at', r.created_at)
          order by r.created_at desc) as reports
      from public.reports r
      join public.profiles who on who.id = r.reporter_id
      left join public.recipes re on re.id = r.recipe_id
      left join public.comments c on c.id = r.comment_id
      join public.profiles p on p.id = coalesce(r.person_id, re.creator_id, c.user_id)
      where r.settled_at is null
      group by r.recipe_id, r.comment_id, r.person_id
    ) t
  ), '[]');
end $$;

-- keep: closes its reports. takeDown: that, and hides it (a person: suspends them). undo: as it
-- was before the last of these. The `safety` function calls this, and pauses a suspended creator's
-- payments first.
create function public.settle_report(kind text, target uuid, action text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  last_ timestamptz;
  why text;
begin
  if not private.is_owner() then raise exception 'Only salt can do that' using errcode = '42501'; end if;
  if kind not in ('recipe', 'comment', 'person') or action not in ('keep', 'takeDown', 'undo') then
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
  else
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

-- What the app asks for at sign-in: whether you run salt, whether you're suspended, and who
-- you've blocked (whose names you can't read any more).
create function public.my_safety() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'owner', private.is_owner(),
    'suspended', private.suspended(),
    'blocked', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by b.created_at desc)
      from public.blocks b join public.profiles p on p.id = b.blocked_id
      where b.blocker_id = (select auth.uid())), '[]'))
$$;
revoke execute on function public.send_report, public.open_reports, public.settle_report,
  public.my_safety from public, anon;
grant execute on function public.send_report, public.open_reports, public.settle_report,
  public.my_safety to authenticated;

-- Newest first, so the app can take them a page at a time.
create or replace function public.search_recipes(q text) returns setof uuid
language sql stable security invoker set search_path = '' as $$
  select r.id from public.recipes r
  where r.title ilike '%' || q || '%' or r.description ilike '%' || q || '%'
     or exists (
       select 1 from public.chapters c, jsonb_array_elements(c.ingredients) i
       where c.recipe_id = r.id and i ->> 'name' ilike '%' || q || '%'
     )
  order by r.posted_at desc, r.id desc
  limit 500
$$;
