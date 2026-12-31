-- Saving a posted recipe, against the live database inside a transaction that rolls back.
-- Every row should read ok = true.
begin;
alter table public.recipes alter column video_ready_at set default now();
create temp table results (step text, ok boolean) on commit drop;
grant all on results to authenticated;
do $$
declare
  rec uuid; owner uuid; other uuid; posted timestamptz; had int; note text; cover real;
  two jsonb := '[{"start":0,"text":"About"},{"start":2.5,"text":"Mix","ingredients":[{"qty":2,"unit":"tbsp","name":"oil","guess":true}],"timing":null}]';
begin
  select r.id, r.creator_id, r.posted_at into rec, owner, posted from public.recipes r where r.duration > 5 limit 1;
  select r.cover_at into cover from public.recipes r where r.id = rec;
  select p.id into other from public.profiles p where p.id <> owner limit 1;
  -- A paid recipe needs payouts set up.
  update public.profiles set payouts_ready = true where id = owner;
  select count(*) into had from public.chapters where recipe_id = rec;

  perform set_config('request.jwt.claims', json_build_object('sub', other, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin
    perform public.save_recipe(rec, 'Stolen', '', 'free', 4, true, two);
    note := 'saved';
  exception when others then note := sqlerrm; end;
  execute 'reset role';
  insert into results values ('someone else is refused', note = 'Not your recipe');
  insert into results values ('and changes nothing', (select r.title <> 'Stolen' from public.recipes r where r.id = rec)
    and (select count(*) = had from public.chapters where recipe_id = rec));

  perform set_config('request.jwt.claims', json_build_object('sub', owner, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin
    perform public.save_recipe(rec, 'Half', '', 'free', 4, true, '[{"start":0},{"start":3},{"start":2}]');
    note := 'saved';
  exception when others then note := sqlerrm; end;
  execute 'reset role';
  insert into results values ('steps out of order are refused', note = 'The steps are out of order');
  insert into results values ('all or nothing', (select r.title <> 'Half' from public.recipes r where r.id = rec)
    and (select count(*) = had from public.chapters where recipe_id = rec));

  execute 'set local role authenticated';
  perform public.save_recipe(rec, 'Mine', 'New', 'paid', 6, true, two);
  execute 'reset role';
  insert into results values ('yours is saved', exists (select 1 from public.recipes r where r.id = rec
    and r.title = 'Mine' and r.description = 'New' and r.access = 'paid' and r.serves = 6));
  insert into results values ('with its steps, and the guess', (select count(*) = 2 from public.chapters where recipe_id = rec)
    and exists (select 1 from public.chapters where recipe_id = rec and position = 1 and start = 2.5 and timing is null
      and ingredients -> 0 ->> 'guess' = 'true'));
  insert into results values ('its thumbnail stays when nothing is said about it',
    (select r.cover_at is not distinct from cover from public.recipes r where r.id = rec));
  execute 'set local role authenticated';
  perform public.save_recipe(rec, 'Mine', 'New', 'paid', 6, true, two, 3.4);
  execute 'reset role';
  insert into results values ('and changes when it''s chosen', (select r.cover_at = 3.4::real from public.recipes r where r.id = rec));
  begin
    update public.recipes set covers = '{1,4,7,10,13}' where id = rec;
    note := 'five';
  exception when check_violation then note := 'refused'; end;
  insert into results values ('four picks at most', note = 'refused');
  -- Payouts that stopped working: what's paid can still be changed, and nothing becomes paid.
  update public.profiles set payouts_ready = false where id = owner;
  execute 'set local role authenticated';
  begin
    perform public.save_recipe(rec, 'Fixed', 'New', 'paid', 6, true, two);
    note := 'saved';
  exception when others then note := sqlerrm; end;
  insert into results values ('without payouts, a paid one can be changed', note = 'saved'
    and (select r.title = 'Fixed' and r.access = 'paid' from public.recipes r where r.id = rec));
  perform public.save_recipe(rec, 'Fixed', 'New', 'free', 6, true, two);
  begin
    perform public.save_recipe(rec, 'Paid', 'New', 'paid', 6, true, two);
    note := 'saved';
  exception when others then note := sqlerrm; end;
  insert into results values ('but a free one can''t become paid', note like '%row-level security%');
  begin
    insert into public.recipes (creator_id, title, duration, access) values (owner, 'New', 30, 'paid');
    note := 'posted';
  exception when others then note := sqlerrm; end;
  insert into results values ('and none is posted as paid', note like '%row-level security%');
  execute 'reset role';
  insert into results values ('posted when it was', (select r.posted_at = posted from public.recipes r where r.id = rec));

  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  insert into results values ('signed out can''t call it', not has_function_privilege('anon',
    'public.save_recipe(uuid,text,text,public.access,int,boolean,jsonb,real)', 'execute'));
end $$;
select * from results;
rollback;
