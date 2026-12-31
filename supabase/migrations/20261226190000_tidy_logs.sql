-- Notes from the app: who's asking is looked up once for a write, not once a row.
alter policy "signed-in people add their own logs" on public.client_logs
  with check (user_id = (select auth.uid()));

-- They were cleared out on every single note, after 30 days. Now once a night: 60 days of the app's notes, and 7 of
-- what the nightly and hourly jobs did, which nothing ever cleared.
drop trigger trim_client_logs on public.client_logs;
drop function private.trim_client_logs();

create function private.tidy_logs() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.client_logs where at < now() - interval '60 days';
  delete from cron.job_run_details where end_time < now() - interval '7 days';
end $$;
revoke execute on function private.tidy_logs() from public, anon, authenticated;

select cron.schedule('tidy-logs', '20 9 * * *', 'select private.tidy_logs()');
