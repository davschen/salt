select 'nobody empties a table' as step, not exists (
  select 1 from information_schema.role_table_grants
  where table_schema = 'public' and grantee in ('anon', 'authenticated')
    and privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES')) as ok
union all
select 'a comment''s time and take-down are the server''s',
  not has_column_privilege('authenticated', 'public.comments', 'created_at', 'INSERT')
  and not has_column_privilege('authenticated', 'public.comments', 'taken_down_at', 'INSERT')
  and not has_column_privilege('authenticated', 'public.comments', 'answers', 'INSERT')
  and has_column_privilege('authenticated', 'public.comments', 'text', 'INSERT')
union all
select 'your terms are for you, signed in',
  has_function_privilege('authenticated', 'public.my_terms()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.my_terms()', 'EXECUTE')
union all
select 'and only your own', (
  with me as (select set_config('request.jwt.claims', json_build_object('sub', id)::text, true) is not null as ok
    from public.profiles order by created_at, id limit 1)
  select me.ok and public.my_terms() ? 'fee_percent' from me);
