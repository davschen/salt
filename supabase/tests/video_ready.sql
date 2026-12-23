-- A recipe shows to others once its video plays, inside a transaction that rolls back.
-- Every row should read ok = true.
begin;
create temp table results (step text, ok boolean) on commit drop;
grant all on results to anon, authenticated;
create function pg_temp.be(who uuid) returns void language plpgsql as $$ begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.sees(who uuid, rec uuid) returns boolean language plpgsql as $$
declare
  n int;
begin
  perform pg_temp.be(who);
  select (select count(*) from public.recipes where id = rec) + (select count(*) from public.chapters where recipe_id = rec)
    + (select count(*) from public.watchable(array[rec])) + (select count(*) from public.search_recipes('Not ready yet')) into n;
  execute 'reset role';
  if n not in (0, 4) then raise exception 'sees some of it: %', n; end if;
  return n = 4;
end $$;
do $$
declare
  ids uuid[] := array(select id from public.profiles where not demo order by created_at, id limit 2);
  rec uuid;
begin
  delete from public.follows; delete from public.news;
  insert into public.follows (follower_id, creator_id) values (ids[2], ids[1]);
  insert into public.recipes (creator_id, title, duration, email_when_ready) values (ids[1], 'Not ready yet', 30, true) returning id into rec;
  insert into public.chapters (recipe_id, position, start, text) values (rec, 0, 0, 'Chop');
  insert into results values ('until its video plays, only its creator sees it, or finds it',
    pg_temp.sees(ids[1], rec) and not pg_temp.sees(ids[2], rec));
  insert into results values ('ready once: then its subscribers are emailed', public.video_is_ready(rec) and not public.video_is_ready(rec));
  insert into results values ('everyone sees it, and a follower is told once',
    pg_temp.sees(ids[2], rec) and (select count(*) = 1 from public.news where person_id = ids[2] and recipe_id = rec));
  perform pg_temp.be(ids[2]);
  begin
    perform public.video_is_ready(rec);
    insert into results values ('only the server says so', false);
  exception when insufficient_privilege then
    insert into results values ('only the server says so', true);
  end;
  execute 'reset role';
end $$;
select * from results;
rollback;
