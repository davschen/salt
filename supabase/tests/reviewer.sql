select 'nobody but the server tries' as step,
  not has_function_privilege('anon', 'public.review_try()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.review_try()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.runs_salt(uuid)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'private.not_ready()', 'EXECUTE') as ok
union all
select 'twenty tries a day', (select count(*) filter (where ok) = 20 and count(*) = 25
  from (select public.review_try() as ok from generate_series(1, 25)) t)
union all
select 'says what is missing', exists (select 1 from private.not_ready() where what like '%no free recipe to watch%');
