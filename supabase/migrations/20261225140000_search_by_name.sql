-- What a recipe is called counts most: the title, then the description, then what goes in, the
-- newest first within each. And what only tastes of a food isn't it: "chicken" doesn't find a
-- tofu with chicken bouillon in it, though "bouillon" and "chicken bouillon" do.
create or replace function public.search_recipes(q text) returns setof uuid
language sql stable security invoker set search_path = '' as $$
  with tastes as (
    -- The food in front of a bouillon, a powder or a sauce.
    select '\m(\S+(?=\s+(?:bone\s+)?(?:bouillon|stock|broth|consomm))'
      || '|(?:chicken|beef|pork|ham|fish|shrimp|prawn|mushroom)(?=\s+(?:powder|cubes?|granules|base|seasoning|flavou?ring)\M)'
      || '|(?:fish|oyster)(?=\s+sauce))' as food
  ), found as (
    select r.id, r.posted_at, case
      when r.title ilike '%' || q || '%' then 1
      when r.description ilike '%' || q || '%' then 2
      when exists (
        select 1 from public.chapters c, jsonb_array_elements(c.ingredients) i, lower(i ->> 'name') name
        where c.recipe_id = r.id and name like '%' || lower(q) || '%'
          and (regexp_replace(name, t.food, '', 'g') like '%' || lower(q) || '%'
            or coalesce(substring(name from t.food), '') not like '%' || lower(q) || '%')
      ) then 3 end as place
    from public.recipes r, tastes t
  )
  select id from found where place is not null
  order by place, posted_at desc, id desc
  limit 500
$$;
