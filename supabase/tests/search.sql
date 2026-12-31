-- What Search finds, and in which order, inside a transaction that rolls back.
-- Every row should read ok = true.
begin;
create temp table results (step text, ok boolean) on commit drop;
do $$
declare
  me uuid := (select id from public.profiles order by created_at, id limit 1);
  rec uuid;
  t record;
  got text;
begin
  delete from public.recipes;
  for t in select * from (values
    (1, 'Chicken cutlet', '', 'chicken breast'), (2, 'Weeknight dinner', 'Crisp chicken and rice.', 'thighs'),
    (3, 'Curry', '', 'boneless Chicken thighs'), (4, 'Mapo tofu', '', 'chicken bouillon'), (5, 'Noodles', '', 'chicken powder'),
    (6, 'Green curry', '', 'fish sauce'), (7, 'Brownies', '', 'cocoa powder'), (8, 'Soup', '', 'low-sodium chicken bone broth')
  ) v (days, title, about, ingredient) loop
    insert into public.recipes (creator_id, title, description, duration, posted_at)
      values (me, t.title, t.about, 30, now() - interval '9 days' + t.days * interval '1 day') returning id into rec;
    insert into public.chapters (recipe_id, position, start, text, ingredients) values
      (rec, 0, 0, 'Cook', jsonb_build_array(jsonb_build_object('qty', 1, 'unit', 'tsp', 'name', t.ingredient)));
  end loop;
  for t in select * from (values
    ('chicken', 'Chicken cutlet, Weeknight dinner, Curry'), ('bouillon', 'Mapo tofu'), ('chicken boui', 'Mapo tofu'),
    ('Chicken powder', 'Noodles'), ('fish', null), ('fish sauce', 'Green curry'), ('cocoa', 'Brownies'), ('broth', 'Soup'),
    ('curry', 'Green curry, Curry')
  ) v (q, wanted) loop
    select string_agg(r.title, ', ' order by s.n) into got
      from public.search_recipes(t.q) with ordinality s (id, n) join public.recipes r on r.id = s.id;
    insert into results values (format('"%s" finds %s (got %s)', t.q, coalesce(t.wanted, 'nothing'), got), got is not distinct from t.wanted);
  end loop;
end $$;
select * from results;
rollback;
