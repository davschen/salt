-- What's between a creator and Salt isn't for everybody to read: their fee, whether they can be paid, whether they're
-- suspended or leaving. The app asks my_terms() for its own since 2026-12-26.

-- These two rules read `payouts_ready` as whoever posts, who can't see it any more.
create function private.can_charge() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and payouts_ready);
$$;
revoke execute on function private.can_charge() from public;
grant execute on function private.can_charge() to authenticated;
alter policy "creators post their own recipes" on public.recipes
  with check (creator_id = (select auth.uid()) and (access = 'free' or (select private.can_charge())));
alter policy "creators edit their own recipes" on public.recipes
  with check (creator_id = (select auth.uid()) and (access = 'free' or (select private.can_charge())));

-- A new column is closed until it's added here.
revoke select on public.profiles from anon, authenticated;
grant select (id, name, bio, price_cents, photo_url, subscribers_count, demo, created_at, trial_days, pick, named, link)
  on public.profiles to anon, authenticated;
