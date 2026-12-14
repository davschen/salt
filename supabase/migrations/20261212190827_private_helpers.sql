-- Internal functions stay out of the public API (security advisor 0028/0029).
-- Trigger functions: nobody calls them directly; triggers still fire.
revoke execute on function public.bump_count() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- The access check moves to a schema the API doesn't expose; policies can still use it.
create schema if not exists private;
grant usage on schema private to anon, authenticated;

create function private.can_watch(recipe uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.recipes r
    where r.id = recipe
      and (
        r.access = 'free'
        or r.creator_id = (select auth.uid())
        or exists (
          select 1 from public.subscriptions s
          where s.creator_id = r.creator_id and s.fan_id = (select auth.uid())
        )
      )
  )
$$;
revoke execute on function private.can_watch(uuid) from public;
grant execute on function private.can_watch(uuid) to anon, authenticated;

drop policy "the intro is free; other steps need access" on public.chapters;
create policy "the intro is free; other steps need access" on public.chapters for select
  using (position = 0 or private.can_watch(recipe_id));
drop function public.can_watch(uuid);
