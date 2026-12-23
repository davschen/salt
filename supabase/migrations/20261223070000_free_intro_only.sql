-- Only an intro is free. The rule before freed whatever came first, so a paid recipe without an
-- intro gave away its first step: words, ingredients and amounts. Ingredient names on paid
-- recipes stay locked too: for some creators the names are the secret. Search goes through the
-- same rule (search_recipes runs as the person searching).
drop policy "the intro is free; other steps need access" on public.chapters;
create policy "an intro is free; steps need access" on public.chapters for select
  using (
    private.can_watch(recipe_id)
    or (
      position = 0
      and exists (select 1 from public.recipes r where r.id = recipe_id and r.intro)
    )
  );
