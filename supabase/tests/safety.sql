-- Reporting, blocking and taking down, inside a transaction that rolls back.
-- Every row should read ok = true.
begin;
alter table public.recipes alter column video_ready_at set default now();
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
do $$
declare
  ids uuid[] := array(select id from public.profiles where not demo order by created_at, id limit 3);
  maker uuid := ids[1]; fan uuid := ids[2]; boss uuid := ids[3];
  rec uuid; com uuid; said text;
begin
  delete from private.owners; insert into private.owners values (boss);
  insert into public.recipes (creator_id, title, duration) values (maker, 'Safety test', 30) returning id into rec;
  insert into public.chapters (recipe_id, position, start, text) values (rec, 0, 0, 'Hi'), (rec, 1, 5, 'Cook');
  insert into public.comments (recipe_id, user_id, text) values (rec, fan, 'Rude') returning id into com;

  perform pg_temp.be(null);
  insert into results values ('anyone sees it at first', (select count(*) = 1 from public.recipes where id = rec)
    and (select count(*) = 2 from public.chapters where recipe_id = rec) and (select count(*) = 1 from public.comments where id = com));

  -- Blocking (the function writes it with the server's rights).
  perform pg_temp.be(fan);
  said := pg_temp.fails(format('insert into public.blocks values (%L, %L)', fan, maker));
  insert into results values ('only the server can block, so payments always end first', said like 'permission denied%');
  execute 'reset role';
  insert into public.blocks values (fan, maker);
  perform pg_temp.be(fan);
  insert into results values ('blocker: no page, recipe, steps or watching',
    not exists (select 1 from public.profiles where id = maker) and not exists (select 1 from public.recipes where id = rec)
    and not exists (select 1 from public.chapters where recipe_id = rec) and not exists (select 1 from public.watchable(array[rec]))
    and not exists (select 1 from public.search_recipes('Safety test')));
  insert into results values ('blocker: can''t comment there', pg_temp.fails(format(
    'insert into public.comments (recipe_id, user_id, text) values (%L, %L, ''x'')', rec, fan)) like '%row-level security%');
  insert into results values ('blocker: sees the name in their list', public.my_safety() -> 'blocked' -> 0 ->> 'id' = maker::text);
  perform pg_temp.be(maker);
  insert into results values ('blocked: no page or comment of theirs either',
    not exists (select 1 from public.profiles where id = fan) and not exists (select 1 from public.comments where id = com));
  insert into results values ('blocked: isn''t told', not exists (select 1 from public.blocks) and public.my_safety() -> 'blocked' = '[]');
  perform pg_temp.be(boss);
  insert into results values ('others still see both', (select count(*) = 2 from public.profiles where id in (fan, maker)));
  perform pg_temp.be(fan);
  delete from public.blocks where blocked_id = maker;
  insert into results values ('unblocked: back', exists (select 1 from public.recipes where id = rec));

  -- Reports.
  perform public.send_report('recipe', rec, 'It’s spam', ' look ');
  perform public.send_report('recipe', rec, 'It’s someone else’s video', '');
  insert into results values ('a report can''t be read or sent as someone else',
    pg_temp.fails('select 1 from public.reports') like 'permission denied%');
  insert into results values ('only the owner sees and settles reports',
    pg_temp.fails('select public.open_reports()') like 'Only salt%'
    and pg_temp.fails(format('select public.settle_report(''recipe'', %L, ''takeDown'')', rec)) like 'Only salt%');
  insert into results values ('nobody makes themselves the owner', pg_temp.fails(format(
    'insert into private.owners values (%L)', fan)) like 'permission denied%');
  insert into results values ('nobody lifts a suspension or a takedown',
    pg_temp.fails('update public.profiles set suspended_at = null') like 'permission denied%'
    and pg_temp.fails('update public.recipes set taken_down_at = null') like 'permission denied%');
  perform pg_temp.be(maker);
  perform public.send_report('comment', com, 'Hate or harassment', 'Not nice');
  perform public.send_report('person', fan, 'It’s a fake or spam account');
  perform pg_temp.be(boss);
  insert into results values ('the owner sees one entry a thing, once a person', (
    select count(*) = 3 and bool_and(jsonb_array_length(r -> 'reports') = 1) from jsonb_array_elements(public.open_reports()) r
    where r ->> 'id' in (rec::text, com::text, fan::text)));

  perform public.settle_report('recipe', rec, 'takeDown');
  insert into results values ('settled: off the list', not exists (
    select 1 from jsonb_array_elements(public.open_reports()) r where r ->> 'id' = rec::text));
  perform pg_temp.be(fan);
  insert into results values ('taken down: gone for others', not exists (select 1 from public.recipes where id = rec)
    and not exists (select 1 from public.chapters where recipe_id = rec) and not exists (select 1 from public.watchable(array[rec])));
  perform pg_temp.be(maker);
  insert into results values ('its creator still has it, with the reason', (select taken_down_reason = 'It’s someone else’s video'
    from public.recipes where id = rec) and (select count(*) = 2 from public.chapters where recipe_id = rec));
  perform pg_temp.be(boss);
  perform public.settle_report('recipe', rec, 'undo');
  perform public.settle_report('comment', com, 'takeDown');
  insert into results values ('undone: back, and back on the list', exists (select 1 from public.recipes where id = rec)
    and exists (select 1 from jsonb_array_elements(public.open_reports()) r where r ->> 'id' = rec::text));
  insert into results values ('a comment comes down', not exists (select 1 from public.comments where id = com));
  perform public.settle_report('comment', com, 'undo');

  perform public.settle_report('person', fan, 'takeDown');
  insert into results values ('suspended: hidden with everything they posted',
    not exists (select 1 from public.profiles where id = fan) and not exists (select 1 from public.comments where id = com));
  perform pg_temp.be(fan);
  insert into results values ('suspended: can''t post', pg_temp.fails(format(
    'insert into public.recipes (creator_id, title, duration) values (%L, ''x'', 3)', fan)) like '%row-level security%'
    and pg_temp.fails(format('insert into public.comments (recipe_id, user_id, text) values (%L, %L, ''x'')', rec, fan)) like '%row-level security%');
  insert into results values ('suspended: is told', (public.my_safety() ->> 'suspended')::boolean);
  perform pg_temp.be(boss);
  perform public.settle_report('person', fan, 'undo');
  insert into results values ('and it can be undone', exists (select 1 from public.profiles where id = fan));
  insert into results values ('the owner can''t suspend themselves', pg_temp.fails(format(
    'select public.settle_report(''person'', %L, ''takeDown'')', boss)) = 'That’s you');
  perform pg_temp.be(null);
  insert into results values ('signed out: none of it', pg_temp.fails('select public.my_safety()') like 'permission denied%'
    and pg_temp.fails('select public.open_reports()') like 'permission denied%');
  execute 'reset role';
end $$;
select * from results;
rollback;
