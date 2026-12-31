-- Old notes go, new ones stay. Every row should read ok = true.
begin;
insert into public.client_logs (kind, area, message, at) values
  ('info', 'test', 'old', now() - interval '61 days'),
  ('info', 'test', 'kept', now() - interval '59 days');
select private.tidy_logs();
select 'notes stay for 60 days' as step,
  array_agg(message) = array['kept'] as ok from public.client_logs where area = 'test'
union all
select 'jobs stay for 7 days', count(*) = 0 from cron.job_run_details where end_time < now() - interval '7 days'
union all
select 'who’s asking is looked up once', with_check ~* 'select auth.uid' from pg_policies
  where tablename = 'client_logs';
rollback;
