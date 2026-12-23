-- Meal calendar replaces Saves. Copy any save made since the first copy into Anytime (free recipes,
-- your own, or subscribed creators'), then drop saves and folders.
insert into public.calendar_entries (owner_id, recipe_id, day, meal)
select s.user_id, s.recipe_id, null, 'dinner'
from public.saves s
join public.recipes r on r.id = s.recipe_id
where not exists (
    select 1 from public.calendar_entries e where e.owner_id = s.user_id and e.recipe_id = s.recipe_id
  )
  and (
    r.access = 'free' or r.creator_id = s.user_id
    or exists (select 1 from public.subscriptions x where x.fan_id = s.user_id and x.creator_id = r.creator_id)
  );

drop table public.folder_items;
drop table public.folders;
drop table public.saves;
drop function if exists private.unsave_from_folders();
alter table public.recipes drop column saves_count;
