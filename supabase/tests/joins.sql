-- Where subscribers came from, inside a transaction that rolls back. Every row should read ok = true.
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
do $$
declare
  ids uuid[] := array(select id from public.profiles where not demo order by created_at, id limit 3);
  maker uuid := ids[1]; fan uuid := ids[2]; other uuid := ids[3];
  rec uuid; theirs uuid; g jsonb; month timestamptz := now() - interval '10 days';
begin
  insert into public.recipes (creator_id, title, duration) values (maker, 'Brings people', 30) returning id into rec;
  insert into public.recipes (creator_id, title, duration) values (fan, 'Not the maker''s', 30) returning id into theirs;
  insert into public.subscriptions (fan_id, creator_id, plan, from_recipe) values (fan, maker, 'month', rec);
  -- Stripe tells us again: still one.
  insert into public.subscriptions (fan_id, creator_id, plan, from_recipe) values (fan, maker, 'month', rec)
    on conflict (fan_id, creator_id) do update set status = 'active', cancel_at_period_end = false;
  insert into public.subscriptions (fan_id, creator_id, plan, from_recipe) values (other, maker, 'month', theirs);

  perform pg_temp.be(maker);
  g := public.my_growth(month);
  insert into results values ('two joined, one from a recipe, none left', g ->> 'joined' = '2' and g ->> 'cancelled' = '0'
    and jsonb_array_length(g -> 'recipes') = 1 and g -> 'recipes' -> 0 ->> 'id' = rec::text and g -> 'recipes' -> 0 ->> 'joined' = '1');
  insert into results values ('who pays what: the creator''s price', g -> 'paying' =
    (select jsonb_build_array(jsonb_build_object('plan', 'month', 'cents', price_cents, 'people', 2)) from public.profiles where id = maker));
  execute 'reset role';
  update public.subscriptions set price_cents = 300 where fan_id = fan and creator_id = maker;
  update public.subscriptions set status = 'trialing' where fan_id = other and creator_id = maker;
  perform pg_temp.be(maker);
  insert into results values ('at the price they joined at, and nobody in a trial',
    public.my_growth(month) -> 'paying' = '[{"plan": "month", "cents": 300, "people": 1}]');
  insert into results values ('nobody can have a year', pg_temp.fails('reset role; update public.subscriptions set plan = ''year''') like '%subscriptions_plan_check%');
  insert into results values ('not from before', public.my_growth(now() + interval '1 day') ->> 'joined' = '0');
  perform pg_temp.be(fan);
  insert into results values ('only your own', public.my_growth(month) ->> 'joined' = '0'
    and pg_temp.fails('select 1 from private.joins') like 'permission denied%');
  perform pg_temp.be(null);
  insert into results values ('not signed out', pg_temp.fails('select public.my_growth(now())') like 'permission denied%');

  execute 'reset role';
  update public.subscriptions set cancel_at_period_end = true where fan_id = fan and creator_id = maker;
  perform pg_temp.be(maker);
  insert into results values ('cancelling counts at once', public.my_growth(month) ->> 'cancelled' = '1');
  execute 'reset role';
  update public.subscriptions set cancel_at_period_end = false where fan_id = fan and creator_id = maker;
  perform pg_temp.be(maker);
  insert into results values ('and not when they change their mind', public.my_growth(month) ->> 'cancelled' = '0');
  execute 'reset role';
  update public.subscriptions set cancel_at_period_end = true where fan_id = fan and creator_id = maker;
  delete from public.subscriptions where fan_id = fan and creator_id = maker;
  delete from public.profiles where id = other;
  insert into results values ('ended: counted once, and no longer a person',
    (select count(*) = 2 from private.joins where creator_id = maker and cancelled_at is not null and fan_id is null));
  insert into public.subscriptions (fan_id, creator_id, plan) values (fan, maker, 'month');
  delete from public.recipes where id = rec;
  perform pg_temp.be(maker);
  g := public.my_growth(month);
  insert into results values ('back again is another; a deleted recipe isn''t listed', g ->> 'joined' = '3' and g ->> 'cancelled' = '2' and g -> 'recipes' = '[]');
  execute 'reset role';
end $$;
select * from results;
rollback;
