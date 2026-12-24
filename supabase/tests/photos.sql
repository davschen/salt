-- Photos of what people made, inside a transaction that rolls back. Every row should read ok = true.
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
-- Puts up a file, as the app would.
create function pg_temp.up(name text) returns text language sql as $$
  select pg_temp.fails(format('insert into storage.objects (bucket_id, name) values (''made'', %L)', name)) $$;
do $$
declare
  ids uuid[] := array(select id from public.profiles where not demo order by created_at, id limit 3);
  maker uuid := ids[1]; fan uuid := ids[2]; boss uuid := ids[3];
  rec uuid; one uuid; two uuid; three uuid; n int;
begin
  delete from private.owners; insert into private.owners values (boss);
  insert into public.recipes (creator_id, title, duration, video_ready_at) values (maker, 'Photo test', 30, now()) returning id into rec;

  perform pg_temp.be(fan);
  insert into public.cooks (recipe_id, user_id) values (rec, fan) returning id into one;
  insert into public.cooks (recipe_id, user_id) values (rec, fan) returning id into two;
  insert into results values ('cooked twice: two rows, one person', (select count(*) = 2 from public.cooks where recipe_id = rec)
    and (select cooks_count = 1 from public.recipes where id = rec));
  insert into results values ('not as someone else, nor with a photo that isn''t there',
    pg_temp.fails(format('insert into public.cooks (recipe_id, user_id) values (%L, %L)', rec, maker)) like '%row-level security%'
    and pg_temp.fails(format('insert into public.cooks (recipe_id, user_id, photo) values (%L, %L, true)', rec, fan)) like 'permission denied%'
    and pg_temp.fails(format('select public.show_photo(%L)', one)) like '%no photo');
  insert into results values ('a file only for something you cooked', pg_temp.up(fan || '/' || one || '.jpg') = 'worked'
    and pg_temp.up(fan || '/' || gen_random_uuid() || '.jpg') like '%row-level security%'
    and pg_temp.up(maker || '/' || one || '.jpg') like '%row-level security%');
  perform public.show_photo(one);
  insert into results values ('and then it shows', (select photo from public.cooks where id = one));

  perform pg_temp.be(maker);
  insert into public.cooks (recipe_id, user_id) values (rec, maker) returning id into three;
  insert into results values ('two people cooked it', (select cooks_count = 2 from public.recipes where id = rec));
  perform pg_temp.be(null);
  insert into results values ('anyone sees it', (select photo from public.cooks where id = one));
  insert into results values ('signed out takes nothing away',
    pg_temp.fails(format('select public.remove_photo(%L)', one)) like 'permission denied%');
  perform pg_temp.be(boss);
  insert into results values ('nobody else puts up or takes away yours',
    pg_temp.fails(format('select public.remove_photo(%L)', one)) = 'Not your photo'
    and pg_temp.fails(format('select public.show_photo(%L)', two)) like '%no photo'
    and pg_temp.up(fan || '/' || two || '.jpg') like '%row-level security%'
    and pg_temp.fails(format('update public.cooks set photo = false where id = %L', one)) like 'permission denied%'
    and pg_temp.fails(format('delete from public.cooks where id = %L', one)) like 'permission denied%');

  -- Reported, and taken down.
  perform public.send_report('photo', one, 'Nudity or violence');
  insert into results values ('salt sees the report', (select r ->> 'kind' = 'photo' and r ->> 'title' = 'Photo test'
      and r ->> 'recipeId' = rec::text and r -> 'by' ->> 'id' = fan::text
    from jsonb_array_elements(public.open_reports()) r where r ->> 'id' = one::text));
  perform public.settle_report('photo', one, 'takeDown');
  insert into results values ('taken down: gone for others, and on that list', not exists (select 1 from public.cooks where id = one)
    and exists (select 1 from jsonb_array_elements(public.taken_down()) r where r ->> 'id' = one::text));
  perform pg_temp.be(fan);
  insert into results values ('its maker still sees it', exists (select 1 from public.cooks where id = one));
  perform pg_temp.be(boss);
  perform public.settle_report('photo', one, 'undo');
  insert into results values ('undone: back', exists (select 1 from public.cooks where id = one));

  -- Hidden like comments.
  execute 'reset role';
  insert into public.blocks values (fan, boss);
  perform pg_temp.be(boss);
  insert into results values ('blocked: not seen', not exists (select 1 from public.cooks where id = one));
  execute 'reset role';
  delete from public.blocks;

  -- Taking it away, and its file.
  insert into results values ('a file that shows isn''t lost', not exists (select 1 from public.lost_photos()));
  perform pg_temp.be(maker);
  perform public.remove_photo(one);
  insert into results values ('a creator takes one off their recipe; the cook stays', (select not photo from public.cooks where id = one));
  execute 'reset role';
  insert into results values ('its report is dealt with', not exists (
    select 1 from jsonb_array_elements(private.gathered_reports(false)) r where r ->> 'id' = one::text));
  insert into results values ('its file has an hour', not exists (select 1 from public.lost_photos()));
  update storage.objects set created_at = now() - interval '2 hours';
  insert into results values ('then it goes', (select count(*) = 1 from public.lost_photos()));
  update storage.objects set created_at = now();
  delete from public.recipes where id = rec;
  insert into results values ('with the recipe it goes at once', (select count(*) = 1 from public.lost_photos()));

  -- A day's worth.
  insert into public.recipes (creator_id, title, duration, video_ready_at) values (maker, 'Photo test 2', 30, now()) returning id into rec;
  insert into storage.objects (bucket_id, name) select 'made', maker || '/' || g || '.jpg' from generate_series(1, 20) g;
  perform pg_temp.be(maker);
  insert into public.cooks (recipe_id, user_id) values (rec, maker) returning id into three;
  insert into results values ('20 photos a day', pg_temp.up(maker || '/' || three || '.jpg') like '%row-level security%');
  for n in 1..60 loop
    perform pg_temp.fails(format('insert into public.cooks (recipe_id, user_id) values (%L, %L)', rec, maker));
  end loop;
  insert into results values ('50 cooks a day', (select count(*) = 50 from public.cooks where user_id = maker));
  execute 'reset role';
end $$;
select * from results;
rollback;
