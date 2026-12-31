-- One place says where this copy is. Every row should read ok = true.
begin;
create temp table results (step text, ok boolean) on commit drop;
-- What was called, instead of the internet.
create temp table called (url text) on commit drop;
create or replace function net.http_post(url text, body jsonb, timeout_milliseconds int default 5000) returns bigint
  language sql as 'insert into pg_temp.called values (url) returning 1::bigint';
do $$ begin
  insert into results select 'no job has an address in it', count(*) = 0 from cron.job where command like '%supabase.co%';
  insert into results select 'all of them call', count(*) >= 5 from cron.job where command like '%private.call(''%';
  insert into results select 'nor has any function', count(*) = 0 from pg_proc
    where pronamespace in ('private'::regnamespace, 'public'::regnamespace) and prosrc like '%supabase.co%';
  insert into results values ('a new copy doesn''t know where it is', not exists (select 1 from private.here));
  perform private.check_payments();
  insert into results select 'and calls nobody', count(*) = 0 from called;
  perform private.this_is('https://two.supabase.co');
  perform private.check_payments(); perform private.set_up();
  insert into results select 'then it calls itself', array_agg(url order by url) = array['https://two.supabase.co/functions/v1/money',
    'https://two.supabase.co/functions/v1/setup'] from called;
  insert into results select 'payments start closed on a new copy', count(*) = 1 from private.not_ready() where what like 'Payments are closed%';
  perform public.keep_stripe_secret('stripe_webhook', 'a'); perform public.keep_stripe_secret('stripe_webhook', 'b');
  insert into results values ('the last secret counts', public.stripe_secrets() = '{"stripe_webhook": "b"}');
  insert into results values ('only the server reads it', not has_function_privilege('authenticated', 'public.stripe_secrets()', 'execute'));
end $$;
select * from results;
rollback;
