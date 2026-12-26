-- One subscription for a pair, whatever order the messages come in. Every row should read ok = true.
begin;
create temp table results (step text, ok boolean) on commit drop;
do $$
declare
  ids uuid[] := array(select id from public.profiles where not demo order by created_at, id limit 2);
  fan uuid := ids[1]; maker uuid := ids[2]; a bigint; b bigint; c bigint;
  sub jsonb := '{"id": "sub_1", "cents": 700, "started": 1790000000, "status": "active", "ends": 1792592000, "ending": false}';
  function_ text;
begin
  delete from public.subscriptions where fan_id = fan and creator_id = maker;
  delete from public.follows where follower_id = fan and creator_id = maker;
  a := public.sync_ticket(fan, maker); b := public.sync_ticket(fan, maker);
  insert into results values
    ('the later one is written', public.sync_write(fan, maker, b, sub || '{"ending": true}')),
    ('the older answer is dropped', not public.sync_write(fan, maker, a, sub));
  insert into results select 'as Stripe said last', cancel_at_period_end and price_cents = 700 and not sample
      and started_at = to_timestamp(1790000000) from public.subscriptions where fan_id = fan and creator_id = maker;
  insert into results select 'and they follow the creator', count(*) = 1 from public.follows where follower_id = fan and creator_id = maker;

  -- Unfollowed since: a renewal doesn't bring it back.
  delete from public.follows where follower_id = fan and creator_id = maker;
  perform public.sync_write(fan, maker, public.sync_ticket(fan, maker), sub);
  insert into results select 'unfollowed stays unfollowed', count(*) = 0 from public.follows where follower_id = fan and creator_id = maker;

  c := public.sync_ticket(fan, maker);
  perform public.sync_write(fan, maker, public.sync_ticket(fan, maker));
  insert into results values ('an ended one isn’t brought back by an older answer', not public.sync_write(fan, maker, c, sub)
    and not exists (select 1 from public.subscriptions where fan_id = fan and creator_id = maker));

  insert into public.subscriptions (fan_id, creator_id, plan) values (fan, maker, 'month');
  perform public.sync_write(fan, maker, public.sync_ticket(fan, maker));
  insert into results select 'a sample stays when nothing is paid', sample from public.subscriptions where fan_id = fan and creator_id = maker;
  perform public.sync_write(fan, maker, public.sync_ticket(fan, maker), sub);
  insert into results select 'and gives way to a real one', not sample and stripe_subscription_id = 'sub_1'
    from public.subscriptions where fan_id = fan and creator_id = maker;

  insert into results values ('nobody there: no number', public.sync_ticket(fan, gen_random_uuid()) is null);
  perform public.raise_alert('test', 'once'); perform public.raise_alert('test', 'twice');
  insert into results select 'one alert for one thing', times = 2 and words = 'twice' from private.alerts where what = 'test';
  insert into results select 'told once', count(*) filter (where what = 'test') = 1 from public.untold();
  perform public.raise_alert('test', 'three times');
  insert into results select 'not again in the same week', count(*) = 0 from public.untold();
  update private.alerts set last_at = now() - interval '8 days'; perform public.raise_alert('test', 'much later');
  insert into results select 'again after a quiet week', count(*) = 1 from public.untold();
  perform private.check_payments(); perform private.check_payments();
  insert into results values ('one check at a time', public.next_check() is not null and public.next_check() is null);
  insert into results select 'which messages never came', array_agg(n) = array['evt_x'] from public.never_came(array['evt_x']) n;
  foreach function_ in array array['public.sync_ticket(uuid, uuid)', 'public.sync_write(uuid, uuid, bigint, jsonb)', 'public.raise_alert(text, text)', 'public.payments_state()'] loop
    insert into results values ('only the server: ' || function_, not has_function_privilege('authenticated', function_, 'execute')
      and has_function_privilege('service_role', function_, 'execute'));
  end loop;
end $$;
select * from results;
rollback;
