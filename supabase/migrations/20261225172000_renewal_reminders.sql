-- When a subscriber was last reminded that it renews by itself (function renewals). Only the
-- server writes it.
alter table public.subscriptions add column reminded_at timestamptz;

select cron.schedule(
  'renewal-reminders',
  '41 15 * * *',
  $$select net.http_post(url := 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/renewals', body := '{}'::jsonb)$$
);
