-- What's between a creator and Salt can't be read by others, and posting still works. Every row should read ok = true.
begin;
create temp table results (step text, ok boolean) on commit drop;
grant all on results to anon, authenticated;
do $$
declare
  maker uuid := (select creator_id from public.recipes order by id limit 1);
  one uuid; col text; said text;
begin
  select id into one from public.recipes where creator_id = maker limit 1;
  update public.profiles set payouts_ready = true where id = maker;
  perform set_config('request.jwt.claims', json_build_object('sub', maker, 'role', 'authenticated')::text, true);
  set local role authenticated;
  foreach col in array array['fee_percent', 'fee_until', 'suspended_at', 'payouts_ready', 'email_on_publish', 'leaving_at'] loop
    begin execute format('select %I from public.profiles limit 1', col); said := 'read';
    exception when insufficient_privilege then said := 'closed'; end;
    insert into results values (col || ' is closed', said = 'closed');
  end loop;
  insert into results select 'what a page shows is open', count(*) = 1 from (select id, name, bio, price_cents, photo_url,
    subscribers_count, demo, created_at, trial_days, pick, named, link from public.profiles where id = maker) p;
  insert into results values ('my own terms', (public.my_terms() ->> 'payouts_ready')::boolean);
  update public.recipes set access = 'paid' where id = one;
  insert into results select 'who can be paid can post a paid recipe', access = 'paid' from public.recipes where id = one;
  update public.profiles set email_on_publish = true where id = maker;
  update public.recipes set access = 'free' where id = one;
  reset role;
  update public.profiles set payouts_ready = false where id = maker;
  set local role authenticated;
  begin update public.recipes set access = 'paid' where id = one; said := 'worked';
  exception when others then said := sqlerrm; end;
  insert into results values ('who can''t, can''t', said like '%row-level security%');
  update public.recipes set access = 'free' where id = one;
  insert into results select 'but a free one', access = 'free' from public.recipes where id = one;
  set local role anon;
  begin perform fee_percent from public.profiles limit 1; said := 'read';
  exception when insufficient_privilege then said := 'closed'; end;
  insert into results values ('nor signed out', said = 'closed');
end $$;
select * from results;
rollback;
