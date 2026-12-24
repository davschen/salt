-- Who to follow, inside a transaction that rolls back. Every row should read ok = true.
begin;
create temp table results (step text, ok boolean) on commit drop;
grant all on results to anon, authenticated;
create function pg_temp.be(who uuid) returns void language plpgsql as $$ begin
  execute 'reset role';
  perform set_config('request.jwt.claims', case when who is null then '{"role":"anon"}'
    else json_build_object('sub', who, 'role', 'authenticated')::text end, true);
  execute case when who is null then 'set local role anon' else 'set local role authenticated' end;
end $$;
create function pg_temp.fails(what text) returns text language plpgsql as $$ begin
  execute what; return 'worked'; exception when others then return sqlerrm; end $$;
create function pg_temp.list() returns uuid[] language sql as $$
  select coalesce(array_agg(c.id order by c.n), '{}') from public.creators_to_follow() with ordinality c (id, recipes, n) $$;
do $$
declare
  ids uuid[] := array(select id from public.profiles where not demo order by created_at, id limit 3);
  a uuid := ids[1]; b uuid := ids[2]; c uuid := ids[3];
begin
  delete from public.recipes;
  insert into public.recipes (creator_id, title, duration, posted_at, video_ready_at) values
    (a, 'Old', 30, now() - interval '9 days', now()), (a, 'Older', 30, now() - interval '10 days', now()),
    (b, 'New', 30, now(), now()), (c, 'Still uploading', 30, now(), null);
  perform pg_temp.be(null);
  insert into results values ('who posted last is first; nobody without something to watch', pg_temp.list() = array[b, a]);
  insert into results values ('with how many', (select f.recipes = 2 from public.creators_to_follow() f where f.id = a));
  perform pg_temp.be(b);
  insert into results values ('not yourself', pg_temp.list() = array[a]);
  insert into results values ('nobody picks themselves', pg_temp.fails('update public.profiles set pick = 1') like 'permission denied%');
  execute 'reset role';
  update public.profiles set pick = 1 where id = a;
  perform pg_temp.be(c);
  insert into results values ('picks first', pg_temp.list() = array[a, b]);
  execute 'reset role';
  insert into public.blocks values (a, c);
  update public.profiles set suspended_at = now() where id = b;
  perform pg_temp.be(c);
  insert into results values ('nobody blocked or suspended', pg_temp.list() = '{}');
  execute 'reset role';
end $$;
select * from results;
rollback;
