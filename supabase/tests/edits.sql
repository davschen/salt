-- What the owner changes is kept, theirs only, inside a transaction that rolls back.
-- Every row should read ok = true.
begin;
alter table public.recipes alter column video_ready_at set default now();
create temp table results (step text, ok boolean) on commit drop;
grant all on results to anon, authenticated;
create function pg_temp.be(who uuid) returns void language plpgsql as $$ begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.fails(what text) returns text language plpgsql as $$ begin
  execute what; return 'worked'; exception when others then return sqlerrm; end $$;
do $$
declare
  ids uuid[] := array(select id from public.profiles where not demo order by created_at, id limit 2);
  rec uuid;
begin
  delete from private.owners; insert into private.owners values (ids[1]); delete from private.edits;
  insert into public.recipes (creator_id, title, duration) values (ids[1], 'Edits test', 30) returning id into rec;
  perform pg_temp.be(ids[2]);
  perform public.keep_edits('a', '{"now": 1}');
  perform pg_temp.be(ids[1]);
  insert into results values ('nobody reads it from the app', pg_temp.fails('select * from private.edits') like 'permission denied%');
  perform public.keep_edits('a', '{"first": 1, "now": 1}');
  perform public.keep_edits('a', '{"now": 2}', rec);
  perform public.keep_edits('post-x', '{"now": 3}', rec);
  perform public.keep_edits('b', '{"now": 1}');
  perform public.forget_edits('b');
  perform public.forget_edits('a');
  execute 'reset role';
  insert into results values ('one row a recipe, its first version kept, others'' not taken, a deleted draft''s gone',
    (select count(*) = 1 and bool_and(key = 'a' and recipe_id = rec and what = '{"first": 1, "now": 3}') from private.edits));
  delete from public.recipes where id = rec;
  insert into results values ('it goes with the recipe', not exists (select 1 from private.edits));
end $$;
select * from results;
rollback;
