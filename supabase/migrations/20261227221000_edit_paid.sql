-- Making a recipe paid needs working payouts; changing one that already was doesn't (planner, 2026-12-27). Before, somebody whose
-- payouts Stripe had stopped couldn't fix a typo.

-- As it was before the change being checked: a stable function sees what the statement started from.
create function private.was_paid(recipe uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.recipes where id = recipe and creator_id = (select auth.uid()) and access = 'paid');
$$;
revoke execute on function private.was_paid(uuid) from public;
grant execute on function private.was_paid(uuid) to authenticated;
alter policy "creators edit their own recipes" on public.recipes
  with check (creator_id = (select auth.uid())
    and (access = 'free' or (select private.can_charge()) or private.was_paid(id)));
