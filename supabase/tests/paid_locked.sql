-- Who gets into a paid recipe, inside a transaction that rolls back: everyone sees that it's
-- there, and its intro; the rest only its creator and who subscribes.
-- Every row should read ok = true.
begin;
create temp table results (step text, ok boolean) on commit drop;
grant all on results to anon, authenticated;
create function pg_temp.be(who uuid) returns void language plpgsql as $$ begin
  execute 'reset role';
  perform set_config('request.jwt.claims', case when who is null then ''
    else json_build_object('sub', who, 'role', 'authenticated')::text end, true);
  execute 'set local role ' || case when who is null then 'anon' else 'authenticated' end;
end $$;
-- What someone gets of a recipe: the steps they can read, then whether it's the whole video,
-- whether a search for something in its last step finds it.
create function pg_temp.gets(who uuid, rec uuid) returns text language plpgsql as $$
declare
  said text;
begin
  perform pg_temp.be(who);
  select concat_ws(' ',
    (select count(*) from public.recipes where id = rec),
    coalesce((select string_agg(position::text, ',' order by position) from public.chapters
      where recipe_id = rec and (text <> '' or ingredients <> '[]' or timing is not null)), '-'),
    (select count(*) from public.watchable(array[rec])),
    (select count(*) from public.search_recipes('saffron') s where s = rec)) into said;
  execute 'reset role';
  return said;
end $$;
create function pg_temp.fails(who uuid, what text) returns boolean language plpgsql as $$
declare
  n int;
begin
  perform pg_temp.be(who);
  execute what;
  get diagnostics n = row_count;
  execute 'reset role';
  return n = 0;
exception when insufficient_privilege then
  execute 'reset role';
  return true;
end $$;
do $$
declare
  ids uuid[] := array(select id from public.profiles where not demo order by created_at, id limit 3);
  maker uuid := ids[1]; fan uuid := ids[2]; payer uuid := ids[3];
  rec uuid; opens boolean; intro_ text; locked text; open_ text := '1 0,1,2 1 1';
begin
  delete from public.subscriptions; delete from public.linked_memberships;
  foreach opens in array array[true, false] loop
    insert into public.recipes (creator_id, title, duration, access, intro, video_ready_at)
      values (maker, 'Locked', 30, 'paid', opens, now()) returning id into rec;
    insert into public.chapters (recipe_id, position, start, text, ingredients) values
      (rec, 0, 0, 'First', '[]'), (rec, 1, 10, 'Then', '[{"name": "rice", "qty": 1, "unit": "cup"}]'),
      (rec, 2, 20, 'Last', '[{"name": "saffron", "qty": 1, "unit": "pinch"}]');
    insert into public.subscriptions (fan_id, creator_id, plan) values (payer, maker, 'month');
    intro_ := case when opens then ', with an intro' else ', without one' end;
    locked := case when opens then '1 0 0 0' else '1 - 0 0' end;
    insert into results values
      ('signed out: locked' || intro_, pg_temp.gets(null, rec) = locked),
      ('a fan who doesn''t pay: locked' || intro_, pg_temp.gets(fan, rec) = locked),
      ('a subscriber: all of it' || intro_, pg_temp.gets(payer, rec) = open_),
      ('its creator: all of it' || intro_, pg_temp.gets(maker, rec) = open_);
    update public.subscriptions set status = 'past_due' where fan_id = payer;
    insert into results values ('declined, and paid before: still all of it' || intro_, pg_temp.gets(payer, rec) = open_);
    update public.subscriptions set status = 'unpaid' where fan_id = payer;
    insert into results values ('declined, and never paid: locked' || intro_, pg_temp.gets(payer, rec) = locked);
    delete from public.subscriptions where fan_id = payer;
    insert into results values ('once their subscription has ended: locked' || intro_, pg_temp.gets(payer, rec) = locked);
    insert into public.linked_memberships (creator_id, email, expires_at)
      select maker, lower(email), now() + interval '1 day' from auth.users where id = fan;
    insert into results values ('linked from Substack: all of it' || intro_, pg_temp.gets(fan, rec) = open_);
    update public.linked_memberships set expires_at = now() - interval '1 day';
    insert into results values ('once that has run out: locked' || intro_, pg_temp.gets(fan, rec) = locked);
    delete from public.linked_memberships;
  end loop;
  insert into results values ('nobody lets themselves in',
    pg_temp.fails(fan, format('insert into public.subscriptions (fan_id, creator_id, plan) values (%L, %L, ''month'')', fan, maker))
    and pg_temp.fails(fan, format('insert into public.linked_memberships (creator_id, email, expires_at) values (%L, ''b@x.co'', now() + interval ''1 day'')', maker))
    and pg_temp.fails(fan, format('update public.recipes set access = ''free'' where id = %L', rec))
    and pg_temp.fails(fan, format('update public.recipes set intro = true where id = %L', rec))
    and pg_temp.fails(fan, format('insert into public.calendar_entries (owner_id, recipe_id, day) values (%L, %L, current_date)', fan, rec)));
end $$;
select * from results;
rollback;
