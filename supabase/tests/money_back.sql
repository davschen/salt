-- Money that goes back, as the database keeps it. Every row should read ok = true.
begin;
create temp table results (step text, ok boolean) on commit drop;
grant all on results to authenticated;
do $$
declare
  maker uuid := (select id from public.profiles where not demo order by created_at, id limit 1);
  row_ jsonb := '{"charge": "ch_1", "account": "acct_t", "cents": 575, "disputed": true, "settled": false}';
begin
  insert into public.billing (profile_id, stripe_account_id) values (maker, 'acct_t')
    on conflict (profile_id) do update set stripe_account_id = 'acct_t';
  perform public.keep_money_back(row_);
  insert into results select 'not settled yet: tried again', array_agg(u) = array['ch_1'] from public.unsettled() u;
  perform public.keep_money_back(row_ || '{"settled": true, "disputed": false}');
  insert into results select 'settled', count(*) = 0 from public.unsettled() u;

  perform private.refund('pi_1', 'they asked', 300); perform private.refund('pi_1', 'they asked', 300);
  insert into results select 'asked twice, one refund', count(*) = 1 from private.refunds where payment = 'pi_1';
  insert into results select 'given out', count(*) = 1 from public.next_refunds();
  insert into results select 'not twice at once', count(*) = 0 from public.next_refunds();
  perform public.refund_done((select id from private.refunds where payment = 'pi_1'), '{"fan": 300}', true);
  insert into results values ('and says so when it is done', private.refund('pi_1', 'they asked', 300) like 'Done before%');
  insert into results values ('only the server', not has_function_privilege('authenticated', 'private.refund(text, text, int)', 'execute')
    and not has_function_privilege('authenticated', 'public.next_refunds()', 'execute')
    and not has_function_privilege('anon', 'public.bar(uuid, uuid, text)', 'execute'));

  perform set_config('request.jwt.claims', json_build_object('sub', maker, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into results select 'the creator sees what went back',
    g -> 'back' -> 0 ->> 'cents' = '575' and (g -> 'back' -> 0 ->> 'disputed')::boolean
    from public.my_growth(now() - interval '1 day') g;
end $$;
select * from results;
rollback;
