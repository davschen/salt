-- Up to four moments of its video that would do as a recipe's thumbnail (seconds), Salt's favourite
-- first, for its creator to choose from. Null: not picked yet. Empty: not picked yet, and `cover_at`
-- is one its creator chose.
alter table public.recipes
  add column covers real[] check (cardinality(covers) <= 4 and 0 <= all (covers));
grant insert (covers), update (cover_at) on public.recipes to authenticated;

-- Saving can change the thumbnail too; null leaves it as it is (an app from before this doesn't say).
drop function public.save_recipe(uuid, text, text, public.access, int, boolean, jsonb);
create function public.save_recipe(
  recipe uuid,
  title text,
  description text,
  access public.access,
  serves int,
  intro boolean,
  -- [{ start, text, ingredients, timing }], in the video's order.
  chapters jsonb,
  cover_at real default null
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  length_ real;
begin
  update public.recipes r
    set title = save_recipe.title, description = save_recipe.description,
        access = save_recipe.access, serves = save_recipe.serves, intro = save_recipe.intro,
        cover_at = coalesce(save_recipe.cover_at, r.cover_at)
    where r.id = recipe and r.creator_id = (select auth.uid())
    returning r.duration into length_;
  if not found then
    raise exception 'Not your recipe' using errcode = '42501';
  end if;

  if jsonb_typeof(chapters) is distinct from 'array' or jsonb_array_length(chapters) = 0 then
    raise exception 'A recipe needs a step';
  end if;
  delete from public.chapters c where c.recipe_id = recipe;
  insert into public.chapters (recipe_id, position, start, text, ingredients, timing)
    select recipe, c.at - 1, (c.of ->> 'start')::real, coalesce(c.of ->> 'text', ''),
           coalesce(c.of -> 'ingredients', '[]'), nullif(c.of -> 'timing', 'null')
    from jsonb_array_elements(chapters) with ordinality as c (of, at);

  -- The first starts the video, and each comes after the one before.
  if exists (
    select 1 from (
      select c.start, lag(c.start) over (order by c.position) as before
      from public.chapters c where c.recipe_id = recipe
    ) s
    where (s.before is null and s.start <> 0) or s.start <= s.before or s.start >= length_
  ) then
    raise exception 'The steps are out of order';
  end if;
end $$;
revoke execute on function public.save_recipe from public, anon;
grant execute on function public.save_recipe to authenticated;
