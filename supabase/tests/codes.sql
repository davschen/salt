-- Sign-in codes: ten wrong guesses and one is over, a new one ends the old one, it lasts 15 minutes. Every row should read ok = true.
begin;
create temp table said (step text, ok boolean);
select public.code_sent('Ann@Example.com', 'right');
insert into said select 'not another within a minute', public.code_length('ann@example.com') is null;
insert into said select 'nine wrong ones', bool_and(not public.code_right('ann@example.com', 'wrong' || n)) from generate_series(1, 9) n;
insert into said select 'and still the right one, in any case', public.code_right('ANN@example.com', 'right');
insert into said select 'once', not public.code_right('ann@example.com', 'right');

select public.code_sent('ann@example.com', 'right');
insert into said select 'ten wrong ones', bool_and(not public.code_right('ann@example.com', 'wrong' || n)) from generate_series(1, 10) n;
insert into said select 'and that code is over', not public.code_right('ann@example.com', 'right');

select public.code_sent('ann@example.com', 'old');
select public.code_sent('ann@example.com', 'new');
insert into said select 'a new one ends the old one', not public.code_right('ann@example.com', 'old');
insert into said select 'and works', public.code_right('ann@example.com', 'new');

select public.code_sent('ann@example.com', 'late');
update private.codes set sent_at = now() - interval '16 minutes';
insert into said select 'not after 15 minutes', not public.code_right('ann@example.com', 'late');
insert into said select 'twenty wrong ones, and it stays short', public.code_length('ann@example.com') = 6;
insert into private.code_misses (email, hour, times) values ('ann@example.com', date_trunc('hour', now()) - interval '3 hours', 10);
insert into said select 'thirty in a day, and the next is long', public.code_length('ann@example.com') = 10;
insert into said select 'nobody else''s is', public.code_length('ben@example.com') = 6;
select public.code_sent('ben@example.com', 'x');
select public.code_unsent('ben@example.com', 'x');
insert into said select 'not sent: another at once', public.code_length('ben@example.com') = 6;
insert into said select 'nobody but the server may ask', not exists (
  select 1 from pg_proc p, unnest(array['anon', 'authenticated']) r
  where p.pronamespace = 'public'::regnamespace and p.proname like 'code\_%' and has_function_privilege(r, p.oid, 'execute'));
select * from said;
rollback;
