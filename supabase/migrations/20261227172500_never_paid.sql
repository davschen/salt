-- Declined when the free trial ended (planner, 2026-12-27): `unpaid`, written by our server for who never paid this creator.
-- The paid recipes and the creator's answers under them close at once. Stripe goes on trying, and a new card opens them.
-- Who has paid before stays `past_due`, and in, for the two weeks.
create or replace function private.can_watch(recipe uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.recipes r
    where r.id = recipe
      and (
        r.creator_id = (select auth.uid())
        or (
          r.video_ready_at is not null
          and r.taken_down_at is null
          and r.creator_id not in (select private.hidden_ids())
          and (
            r.access = 'free'
            or exists (
              select 1 from public.subscriptions s
              where s.creator_id = r.creator_id and s.fan_id = (select auth.uid()) and s.status is distinct from 'unpaid'
            )
            or private.linked_to(r.creator_id)
          )
        )
      )
  )
$$;

create or replace function private.comment_locked(c public.comments, reader uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select c.reply_to is not null and exists (
    select 1 from public.recipes r
    where r.id = c.recipe_id and r.access <> 'free' and c.user_id = r.creator_id
      and r.creator_id is distinct from reader
      and not exists (
        select 1 from public.subscriptions s where s.creator_id = r.creator_id and s.fan_id = reader and s.status is distinct from 'unpaid')
      and not exists (
        select 1 from auth.users u join public.linked_memberships m on m.email = lower(u.email)
        where u.id = reader and u.email_confirmed_at is not null
          and m.creator_id = r.creator_id and m.expires_at > now()))
$$;
