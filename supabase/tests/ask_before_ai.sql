-- Inside a transaction that rolls back. Every row should read ok = true.
begin;
create temp table results (step text, ok boolean) on commit drop; grant all on results to public;
do $$
declare me uuid; other uuid;
begin
  select id into me from public.profiles order by created_at, id limit 1;
  select id into other from public.profiles where id <> me limit 1;
  insert into results values ('nobody said yes yet', not public.may_read(me));
  perform set_config('request.jwt.claims', json_build_object('sub', me, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into results values ('and it says so to them', not (public.my_terms() ->> 'ai_yes')::boolean);
  perform public.say_ai_yes(); perform public.say_ai_yes();
  insert into results values ('a yes is kept, once', (public.my_terms() ->> 'ai_yes')::boolean);
  reset role;
  insert into results values ('and is only theirs', public.may_read(me) and not public.may_read(other)
    and not has_function_privilege('authenticated', 'public.may_read(uuid)', 'EXECUTE')
    and not has_function_privilege('anon', 'public.say_ai_yes()', 'EXECUTE'));
end $$;
select * from results;
rollback;
