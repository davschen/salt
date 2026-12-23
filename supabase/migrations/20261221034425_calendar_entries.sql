-- Meal calendar (replaces Saves): one private calendar per person. An entry is a recipe on a day
-- and meal, or with no day ("Anytime").
create type public.meal as enum ('breakfast', 'lunch', 'dinner');

create table public.calendar_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  day date,
  meal public.meal not null default 'dinner',
  created_at timestamptz not null default now()
);
create index calendar_entries_owner_day on public.calendar_entries (owner_id, day);
create index calendar_entries_recipe on public.calendar_entries (recipe_id);

alter table public.calendar_entries enable row level security;
create policy "your calendar: read" on public.calendar_entries for select to authenticated
  using (owner_id = (select auth.uid()));
-- Only recipes you can watch: free ones, your own, or a creator you subscribe to.
create policy "your calendar: add" on public.calendar_entries for insert to authenticated
  with check (owner_id = (select auth.uid()) and private.can_watch(recipe_id));
create policy "your calendar: move" on public.calendar_entries for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "your calendar: remove" on public.calendar_entries for delete to authenticated
  using (owner_id = (select auth.uid()));
grant select, insert, delete on public.calendar_entries to authenticated;
grant update (day, meal) on public.calendar_entries to authenticated;

-- "On calendars": how many people have a recipe on theirs (shown to its creator).
alter table public.recipes add column calendar_count integer not null default 0;
create function private.count_calendars() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r uuid := coalesce(new.recipe_id, old.recipe_id);
begin
  update public.recipes set calendar_count =
    (select count(distinct e.owner_id) from public.calendar_entries e where e.recipe_id = r)
  where id = r;
  return null;
end $$;
create trigger calendar_count after insert or delete on public.calendar_entries
  for each row execute function private.count_calendars();

-- Saves become Anytime entries: free recipes, your own, and paid ones from creators you
-- subscribe to. (Saves and folders are dropped once the app has switched over.)
insert into public.calendar_entries (owner_id, recipe_id, created_at)
select s.user_id, s.recipe_id, s.created_at
from public.saves s join public.recipes r on r.id = s.recipe_id
where r.access = 'free' or r.creator_id = s.user_id
   or exists (select 1 from public.subscriptions x where x.creator_id = r.creator_id and x.fan_id = s.user_id);
