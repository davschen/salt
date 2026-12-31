-- A creator who's leaving is there for those who pay, and for nobody else. Every row should read ok = true.
begin;
create temp table results (step text, ok boolean) on commit drop;
grant all on results to anon, authenticated;
create function pg_temp.be(who uuid) returns void language plpgsql as $$ begin
  execute 'reset role';
  perform set_config('request.jwt.claims', case when who is null then '{"role":"anon"}'
    else json_build_object('sub', who, 'role', 'authenticated')::text end, true);
  execute case when who is null then 'set local role anon' else 'set local role authenticated' end;
end $$;
do $$
declare
  maker uuid := (select creator_id from public.recipes order by id limit 1);
  ids uuid[] := array(select id from public.profiles where id <> maker order by created_at, id limit 2);
  fan uuid := ids[1]; other uuid := ids[2]; said text;
begin
  delete from public.subscriptions where creator_id = maker;
  insert into public.subscriptions (fan_id, creator_id, plan) values (fan, maker, 'month');
  update public.profiles set leaving_at = now() + interval '20 days' where id = maker;
  perform pg_temp.be(fan);
  insert into results select 'who pays still sees them', count(*) = 1 from public.profiles where id = maker;
  insert into results select 'and their recipes', count(*) > 0 from public.recipes where creator_id = maker;
  perform pg_temp.be(other);
  insert into results select 'nobody else does', count(*) = 0 from public.profiles where id = maker;
  insert into results select 'nor their recipes', count(*) = 0 from public.recipes where creator_id = maker;
  perform pg_temp.be(null);
  insert into results select 'nor signed out', count(*) = 0 from public.profiles where id = maker;
  perform pg_temp.be(maker);
  insert into results select 'they see themselves, and the day', count(*) = 1 and public.my_terms() ->> 'leaving_at' is not null
    from public.profiles where id = maker;
  begin
    update public.profiles set leaving_at = null where id = maker; said := 'worked';
  exception when others then said := sqlerrm; end;
  insert into results values ('and can''t change it past Stripe', said like 'permission denied%');
  execute 'reset role';
  insert into results select 'not over yet', count(*) = 0 from public.gone_by_now();
  update public.profiles set leaving_at = now() - interval '1 minute' where id = maker;
  insert into results select 'over', array_agg(g) = array[maker] from public.gone_by_now() g;
  perform private.refund_days(maker, '2027-01-04', null, 'suspended');
  insert into results values ('the same days once', private.refund_days(maker, '2027-01-04', null, 'again') like 'Asked for%');
end $$;
select * from results;
rollback;
