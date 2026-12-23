-- Founding creators (creator tools, task 2): salt's fee is 0% until a date, then 10%.
-- Set by the owner only (private.make_founding); creators can read these but never change them.
alter table public.profiles
  add column fee_percent int not null default 10 check (fee_percent between 0 and 10),
  add column fee_until date;
-- No update grant on these columns for authenticated: only the owner's SQL and the server change them.

-- The owner runs: select private.make_founding('<creator id>', '2027-12-31');
create function private.make_founding(creator uuid, until date) returns void
language sql security definer set search_path = '' as $$
  update public.profiles set fee_percent = 0, fee_until = until where id = creator;
$$;
revoke all on function private.make_founding(uuid, date) from public, anon, authenticated;

-- Every morning, the fee-reset function moves founding creators whose year is over back to 10%
-- on their existing Stripe subscriptions (Stripe keeps a subscription's fee from its start).
create extension if not exists pg_net;
create extension if not exists pg_cron;
select cron.schedule(
  'founding-fee-reset',
  '17 7 * * *',
  $$select net.http_post(url := 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/fee-reset', body := '{}'::jsonb)$$
);
