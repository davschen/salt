-- The moment of its video a recipe is shown by (seconds): the most appetizing shot, picked on the
-- phone while the recipe is made. Null: the middle. Without one, the `video` function picks it once.
alter table public.recipes
  add column cover_at real check (cover_at >= 0),
  add column cover_tried_at timestamptz;
grant insert (cover_at) on public.recipes to authenticated;
insert into private.limits values ('cover', 80);
create index recipes_uncovered on public.recipes (posted_at) where cover_at is null and cover_tried_at is null;
select cron.schedule(
  'videos-ready',
  '* * * * *',
  $$select net.http_post(url := 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/video', body := '{"action": "ready"}'::jsonb)
    where exists (select 1 from public.recipes where mux_asset_id is not null and (
      ((video_ready_at is null or timers_read_at is null) and posted_at > now() - interval '1 day')
      or (video_ready_at is not null and cover_at is null and cover_tried_at is null)))$$
);
