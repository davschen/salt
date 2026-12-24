-- Timers that couldn't be read before a recipe was posted are read afterwards, once (the `video`
-- function, right after the video is linked, or here a minute later).
alter table public.recipes add column timers_read_at timestamptz;
update public.recipes set timers_read_at = now() where posted_at < '2026-12-24';
create index recipes_untimed on public.recipes (posted_at) where timers_read_at is null;
select cron.schedule(
  'videos-ready',
  '* * * * *',
  $$select net.http_post(url := 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/video', body := '{"action": "ready"}'::jsonb)
    where exists (select 1 from public.recipes where (video_ready_at is null or timers_read_at is null)
      and mux_asset_id is not null and posted_at > now() - interval '1 day')$$
);
