-- Somebody new, before and after they give a name, inside a transaction that rolls back. Every row should read ok = true.
begin;
create temp table results (step text, ok boolean) on commit drop;
grant all on results to authenticated;
do $$
declare
  a uuid; b uuid; c uuid; p public.profiles;
begin
  insert into auth.users (email) values ('jane.doe.1987@x.co') returning id into a;
  select * into p from public.profiles where id = a;
  insert into results values ('no part of their email, and no name yet', p.name = 'New cook' and not p.named);

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update public.profiles set name = 'New cook', bio = 'I bake.' where id = a;
  select name, named into p.name, p.named from public.profiles where id = a;
  insert into results values ('a bio isn''t a name', not p.named);
  begin
    update public.profiles set named = true where id = a;
    insert into results values ('the app can''t say it itself', false);
  exception when insufficient_privilege then
    insert into results values ('the app can''t say it itself', true);
  end;
  update public.profiles set name = 'Jane' where id = a;
  select name, named into p.name, p.named from public.profiles where id = a;
  insert into results values ('named once they give one', p.named and p.name = 'Jane');
  reset role;

  insert into auth.users (email, raw_user_meta_data) values ('b2@x.co', '{"name": " Bo "}') returning id into b;
  insert into auth.users (email, raw_user_meta_data) values ('c2@x.co', '{"name": "  "}') returning id into c;
  insert into results values ('a name given while signing in is theirs', (select name = 'Bo' and named from public.profiles where id = b));
  insert into results values ('spaces aren''t a name', (select name = 'New cook' and not named from public.profiles where id = c));
end $$;
select * from results;
rollback;
