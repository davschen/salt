-- Daily limits, inside a transaction that rolls back. Every row should read ok = true.
begin;
create temp table results (step text, ok boolean) on commit drop;
do $$
declare
  ids uuid[] := array(select id from public.profiles where not demo order by created_at, id limit 2);
  said boolean[];
begin
  update private.limits set times = 2 where what = 'split';
  said := array[public.use_up(ids[1], 'split'), public.use_up(ids[1], 'split'), public.use_up(ids[1], 'split')];
  insert into results values
    ('as often as the limit, not once more', said = array[true, true, false]),
    ('others, and other things, have their own', public.use_up(ids[2], 'split') and public.use_up(ids[1], 'hear'));
  update private.usage set day = day - 1;
  insert into results values ('a new day starts over', public.use_up(ids[1], 'split'));
  insert into results values ('only the server counts', not has_function_privilege('authenticated', 'public.use_up(uuid, text)', 'execute')
    and not has_schema_privilege('anon', 'private', 'create') and not has_table_privilege('authenticated', 'private.usage', 'select'));
end $$;
select * from results;
rollback;
