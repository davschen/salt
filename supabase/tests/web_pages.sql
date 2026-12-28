-- What the web shows of an owner's test recipes: nothing. And a look at your own page, for an hour. Every row should read ok = true.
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
create function pg_temp.post(who uuid, what text, paid boolean default false) returns uuid language plpgsql as $$
declare made uuid; begin
  insert into public.recipes (creator_id, title, duration, access, intro, video_ready_at)
    values (who, what, 30, (case when paid then 'paid' else 'free' end)::public.access, true, now()) returning id into made;
  insert into public.chapters (recipe_id, position, start, text, ingredients)
    values (made, 0, 0, 'About', '[]'), (made, 1, 10, 'Zymurgy ' || what, '[]');
  return made;
end $$;
create function pg_temp.person(called text) returns uuid language sql as $$
  insert into auth.users (email, raw_user_meta_data) values (gen_random_uuid() || '@x.co', jsonb_build_object('name', called)) returning id $$;
-- Everything somebody can get hold of about these recipes.
create function pg_temp.sees(who uuid, ids uuid[]) returns text language plpgsql as $$
declare said text; begin
  perform pg_temp.be(who);
  select concat_ws(' ', (select count(*) from public.recipes where id = any(ids)),
    (select count(*) from public.chapters where recipe_id = any(ids)), (select count(*) from public.watchable(ids)),
    (select count(*) from public.search_recipes('Testdish') s where s = any(ids)),
    (select count(*) from public.comments where recipe_id = any(ids)), (select count(*) from public.cooks where recipe_id = any(ids)),
    (select jsonb_array_length(public.comments_on(ids[1])))) into said;
  execute 'reset role';
  return said;
end $$;
do $$
declare
  boss uuid := pg_temp.person('Boss'); cook uuid := pg_temp.person('Zed'); fan uuid := pg_temp.person('Fan'); new_ uuid := pg_temp.person('New');
  tests uuid[]; own uuid; theirs uuid; got jsonb; url text; url2 text;
begin
  insert into private.owners (id) values (boss);
  tests := array[pg_temp.post(boss, 'Testdish free'), pg_temp.post(boss, 'Testdish paid', true)];
  own := pg_temp.post(boss, 'My own'); theirs := pg_temp.post(cook, 'Soup');
  insert into public.comments (recipe_id, user_id, text) values (tests[1], fan, 'Nice');
  insert into public.cooks (recipe_id, user_id) values (tests[1], fan);

  insert into results values ('signed out: nothing of an owner''s tests', pg_temp.sees(null, tests) = '0 0 0 0 0 0 0');
  insert into results values ('signed in, as before', pg_temp.sees(fan, tests) = '2 3 1 2 1 1 1');
  insert into results values ('another creator''s are there signed out', pg_temp.sees(null, array[theirs]) = '1 2 1 0 0 0 0');

  got := public.link_page('boss');
  insert into results values ('the page is open, without them', got ->> 'name' = 'Boss' and got -> 'recipes' = '[]');
  insert into results values ('and without a word of them', got::text not ilike '%testdish%');
  insert into private.on_web values (own);
  insert into results values ('one that''s named is on it', (select jsonb_agg(r -> 'title') = '["My own"]' from jsonb_array_elements(public.link_page('boss') -> 'recipes') r));
  insert into results values ('and plays signed out', pg_temp.sees(null, array[own]) = '1 2 1 0 0 0 0');
  insert into results values ('a creator''s page has theirs', jsonb_array_length(public.link_page('zed') -> 'recipes') = 1);
  delete from public.recipes where id = theirs;
  insert into results values ('without a recipe it''s still a page', public.link_page('zed') -> 'recipes' = '[]');
  update public.profiles set leaving_at = now() + interval '9 days' where id = cook;
  insert into results values ('not of who''s leaving', public.link_page('zed') is null);
  perform pg_temp.be(cook);
  insert into results values ('nor an address to it', public.my_page() is null);
  perform pg_temp.be(new_);
  insert into results values ('nobody''s before their first recipe', public.my_page() is null);
  execute 'reset role';
  update public.profiles set leaving_at = null where id = cook;
  perform pg_temp.be(cook);
  insert into results values ('a creator gets the plain address', public.my_page() = 'https://cookwithsalt.com/zed');

  perform pg_temp.be(boss);
  url := public.my_page(); url2 := public.my_page();
  insert into results values ('an owner gets one that can''t be guessed', url ~ '^https://cookwithsalt\.com/_/preview/[0-9a-f]{64}$' and url <> url2);
  insert into results values ('nobody asks for it past the web', pg_temp.fails('select public.preview_page(''x'')') like 'permission denied%');
  perform pg_temp.be(null);
  insert into results values ('not signed out', pg_temp.fails('select public.my_page()') like 'permission denied%');
  execute 'reset role';
  got := public.preview_page(split_part(url, '/', 6));
  insert into results values ('everything is on it', jsonb_array_length(got -> 'recipes') = 3 and got ->> 'link' = 'boss');
  insert into results values ('both work', public.preview_page(split_part(url2, '/', 6)) is not null);
  insert into results values ('another token doesn''t', public.preview_page(repeat('0', 64)) is null and public.preview_page('') is null);
  insert into results values ('the token isn''t kept', not exists (select 1 from private.previews v where encode(v.hash, 'hex') = split_part(url, '/', 6)));
  update private.previews set until_at = now() - interval '1 second';
  insert into results values ('over after an hour', public.preview_page(split_part(url, '/', 6)) is null);
end $$;
select * from results;
rollback;
