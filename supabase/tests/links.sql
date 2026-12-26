-- A creator's link, inside a transaction that rolls back. Every row should read ok = true.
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
create function pg_temp.post(who uuid, what text, paid boolean default false) returns uuid language sql as $$
  insert into public.recipes (creator_id, title, duration, access, video_ready_at)
  values (who, what, 30, (case when paid then 'paid' else 'free' end)::public.access, now()) returning id $$;
create function pg_temp.person(called text) returns uuid language sql as $$
  insert into auth.users (email, raw_user_meta_data) values (gen_random_uuid() || '@x.co', jsonb_build_object('name', called)) returning id $$;
do $$
declare
  ann uuid := pg_temp.person('Zoë Übel''s Kitchen!'); two uuid := pg_temp.person('zoe ubels kitchen');
  far uuid := pg_temp.person('王'); app uuid := pg_temp.person('Support'); long uuid := pg_temp.person(repeat('very long ', 5));
  got jsonb; hidden uuid; i int;
begin
  insert into results values ('a new price starts at $7', (select price_cents = 700 from public.profiles where id = ann));
  insert into results values ('none before the first recipe', (select link is null from public.profiles where id = ann));
  perform pg_temp.be(ann);
  insert into results values ('and none to change', public.change_link('zoe') ->> 'error' = 'none');
  execute 'reset role';
  perform pg_temp.post(ann, 'One'); perform pg_temp.post(two, 'Two'); perform pg_temp.post(far, 'Three');
  perform pg_temp.post(app, 'Four'); perform pg_temp.post(long, 'Five');
  insert into results values ('made from the name', (select link = 'zoe-ubels-kitchen' from public.profiles where id = ann));
  insert into results values ('a number when it''s taken', (select link = 'zoe-ubels-kitchen-2' from public.profiles where id = two));
  insert into results values ('something, whatever the letters', (select link ~ '^cook-\d+$' from public.profiles where id = far));
  insert into results values ('not a word salt needs', (select link = 'support-2' from public.profiles where id = app));
  insert into results values ('not too long', (select char_length(link) between 2 and 30 and link !~ '-$' from public.profiles where id = long));
  perform pg_temp.post(ann, 'Another');
  insert into results values ('one, however many recipes', (select count(*) = 1 from private.links where person_id = ann));

  perform pg_temp.be(ann);
  insert into results values ('theirs to change', public.change_link(' Zoe ') = '{"link": "zoe"}');
  insert into results values ('the same again is fine', public.change_link('zoe') = '{"link": "zoe"}');
  insert into results select 'not ' || bad, public.change_link(bad) ->> 'error' = 'letters'
    from unnest(array['z', 'zoë', 'a b', 'a--b', '-a', 'a-', 'a/b', '../x', repeat('a', 31), '']) bad;
  insert into results select 'kept: ' || word, public.change_link(word) ->> 'error' = 'kept'
    from unnest(array['salt', 'terms', 'privacy', 'support', 'help', 'about', 'app', 'api', 'admin', 'www', 'recipe', 'creator', 'settings', 'sign-in', 'salt-support']) word;
  insert into results values ('not past the app', pg_temp.fails('update public.profiles set link = ''x1'' where id = auth.uid()') like 'permission denied%');
  insert into results values ('nobody reads the old ones', pg_temp.fails('select 1 from private.links') like 'permission denied%');
  insert into results values ('nor asks for a page past the web', pg_temp.fails('select public.link_page(''zoe'')') like 'permission denied%');
  perform pg_temp.be(two);
  insert into results values ('not somebody''s', public.change_link('zoe') ->> 'error' = 'taken');
  insert into results values ('nor one they had', public.change_link('zoe-ubels-kitchen') ->> 'error' = 'taken');
  perform pg_temp.be(null);
  insert into results values ('not signed out', pg_temp.fails('select public.change_link(''x1'')') like 'permission denied%');
  execute 'reset role';

  insert into results values ('no page until the owner says so', public.link_page('zoe') is null);
  update public.profiles set demo = true where id = ann;
  insert into results values ('not the sample creator''s either', public.link_page('zoe') is null);
  -- As it'll be once pages are open.
  execute 'create or replace function private.page_open(person public.profiles) returns boolean language sql immutable as ''select person.demo''';
  got := public.link_page('ZOE');
  insert into results values ('a page with their recipes, newest first', got ->> 'name' = 'Zoë Übel''s Kitchen!' and jsonb_array_length(got -> 'recipes') = 2);
  insert into results values ('nothing else about a recipe', (select bool_and(r - 'id' - 'title' - 'paid' - 'credit' = '{}') from jsonb_array_elements(got -> 'recipes') r));
  insert into results values ('an old one leads to the new', public.link_page('zoe-ubels-kitchen') = '{"moved": "zoe"}');
  hidden := pg_temp.post(ann, 'Taken down');
  update public.recipes set taken_down_at = now() where id = hidden;
  insert into public.recipes (creator_id, title, duration) values (ann, 'Not ready', 30);
  insert into results values ('not what''s taken down or can''t play yet', jsonb_array_length(public.link_page('zoe') -> 'recipes') = 2);
  update public.profiles set suspended_at = now() where id = ann;
  insert into results values ('nobody suspended', public.link_page('zoe') is null and public.link_page('zoe-ubels-kitchen') is null);
  update public.profiles set suspended_at = null where id = ann;

  perform pg_temp.be(ann);
  insert into results values ('back to one of their own', public.change_link('zoe-ubels-kitchen') ->> 'link' = 'zoe-ubels-kitchen');
  for i in 1..8 loop perform public.change_link('zoe-' || i); end loop;
  insert into results values ('ten at most', public.change_link('zoe-99') ->> 'error' = 'often');
  execute 'reset role';
  delete from public.recipes where creator_id = ann;
  delete from public.profiles where id = ann;
  insert into results values ('gone, and theirs for good', public.link_page('zoe') is null);
  perform pg_temp.be(two);
  insert into results values ('also after they left', public.change_link('zoe') ->> 'error' = 'taken');
  execute 'reset role';
end $$;
select * from results;
rollback;
