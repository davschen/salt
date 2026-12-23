-- A posted recipe shows to others once its video can play; until then only to its creator.
alter table public.recipes
  add column video_ready_at timestamptz,
  -- Its creator wants subscribers emailed, as soon as there's something to watch.
  add column email_when_ready boolean not null default false;
update public.recipes set video_ready_at = now() where mux_playback_id is not null;
create index recipes_not_ready on public.recipes (posted_at) where video_ready_at is null;

drop policy "recipe overviews are public, unless hidden" on public.recipes;
create policy "recipe overviews are public once they play, unless hidden" on public.recipes for select
  using (
    creator_id = (select auth.uid())
    or (video_ready_at is not null and taken_down_at is null
      and creator_id <> all (array(select private.hidden_ids())))
  );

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
              where s.creator_id = r.creator_id and s.fan_id = (select auth.uid())
            )
            or private.linked_to(r.creator_id)
          )
        )
      )
  )
$$;

-- Its video can play: others see it and its followers hear. True, once, when subscribers are to
-- be emailed too.
create function public.video_is_ready(recipe uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  email boolean;
begin
  update public.recipes r set video_ready_at = now()
    where r.id = recipe and r.video_ready_at is null
    returning r.email_when_ready into email;
  if not found then return false; end if;
  perform public.announce_recipe(recipe);
  return email;
end $$;
revoke execute on function public.video_is_ready(uuid) from public, anon, authenticated;
grant execute on function public.video_is_ready(uuid) to service_role;

-- The `video` function looks as soon as a video is linked; this catches what it missed.
select cron.schedule(
  'videos-ready',
  '* * * * *',
  $$select net.http_post(url := 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/video', body := '{"action": "ready"}'::jsonb)
    where exists (select 1 from public.recipes where video_ready_at is null
      and mux_asset_id is not null and posted_at > now() - interval '1 day')$$
);
