-- Who a payment on the web belongs to and whether it stands. Every row should read ok = true.
begin;
create temp table results (step text, ok boolean) on commit drop;
create function pg_temp.person(address text) returns uuid language sql as $$
  insert into auth.users (email) values (address) returning id $$;
do $$
declare
  ann uuid := pg_temp.person('ann@x.co'); maria uuid := pg_temp.person('maria@x.co'); bo uuid := pg_temp.person('bo@x.co'); link text;
begin
  insert into results values ('capitals and spaces are one person', public.person_by_email('  Ann@X.co ') = ann);
  insert into results values ('nobody we know', public.person_by_email('zz@x.co') is null);
  insert into results values ('new to her: it stands', public.web_claim('sub_1', 'cus_1', ann, maria, true) = jsonb_build_object('verdict', 'in', 'person', ann, 'creator', maria, 'settled', false));
  insert into results values ('the customer is theirs, for the app too', exists (select 1 from public.customers where id = 'cus_1' and profile_id = ann)
    and (select stripe_customer_id = 'cus_1' from public.billing where profile_id = ann));
  insert into public.past_subscriptions (fan_id, creator_id) values (ann, maria);
  insert into results values ('asked again, the same answer', public.web_claim('sub_1', 'cus_1', ann, maria, true) ->> 'verdict' = 'in');
  insert into results values ('free days only once', public.web_claim('sub_2', 'cus_2', ann, maria, true) ->> 'verdict' = 'trial');
  insert into results values ('another customer, and the app keeps its own', (select count(*) = 2 from public.customers where profile_id = ann)
    and (select stripe_customer_id = 'cus_1' from public.billing where profile_id = ann));
  insert into results values ('paying from day one is fine', public.web_claim('sub_3', 'cus_3', ann, maria, false) ->> 'verdict' = 'in');
  insert into public.subscriptions (fan_id, creator_id, plan, sample) values (ann, maria, 'month', false);
  insert into results values ('they subscribe already', public.web_claim('sub_4', 'cus_4', ann, maria, false) ->> 'verdict' = 'already');
  insert into results values ('their own page', public.web_claim('sub_5', 'cus_5', maria, maria, false) ->> 'verdict' = 'self');
  insert into public.blocks (blocker_id, blocked_id) values (maria, bo);
  insert into results values ('somebody she blocked', public.web_claim('sub_6', 'cus_6', bo, maria, false) ->> 'verdict' = 'gone');
  delete from public.blocks;
  perform public.bar(bo, maria, 'du_1');
  insert into results values ('after a dispute', public.web_claim('sub_7', 'cus_7', bo, maria, false) ->> 'verdict' = 'gone');
  delete from private.barred;
  update public.profiles set leaving_at = now() where id = maria;
  insert into results values ('she''s leaving', public.web_claim('sub_8', 'cus_8', bo, maria, false) ->> 'verdict' = 'gone');
  update public.profiles set leaving_at = null, suspended_at = now() where id = maria;
  insert into results values ('she''s suspended', public.web_claim('sub_9', 'cus_9', bo, maria, false) ->> 'verdict' = 'gone');
  insert into results values ('settled once', public.web_settle('sub_1', 'in') and not public.web_settle('sub_1', 'gone'));
  insert into results values ('and it stays that', public.web_sub('sub_1') ->> 'verdict' = 'in' and (public.web_sub('sub_1') ->> 'settled')::boolean);
  insert into results values ('three, then no more', public.web_try('a', 'link', 3) and public.web_try('a', 'link', 3) and public.web_try('a', 'link', 3)
    and not public.web_try('a', 'link', 3) and public.web_try('b', 'link', 3) and public.web_try('a', 'join', 3));
  link := public.manage_link(ann);
  insert into results values ('a link can''t be guessed', link ~ '^[0-9a-f]{64}$');
  insert into results values ('it knows whose it is', public.use_manage_link(link) = ann);
  insert into results values ('once', public.use_manage_link(link) is null);
  link := public.manage_link(ann);
  update private.manage_links set until_at = now();
  insert into results values ('for an hour', public.use_manage_link(link) is null);
  insert into results select 'only the server: ' || f, not has_function_privilege('anon', 'public.' || f, 'execute') and not has_function_privilege('authenticated', 'public.' || f, 'execute')
    from unnest(array['person_by_email(text)', 'web_claim(text,text,uuid,uuid,boolean)', 'web_sub(text)', 'web_settle(text,text)', 'web_try(text,text,int)', 'manage_link(uuid)', 'use_manage_link(text)']) f;
  insert into results values ('nor whose customer', not has_table_privilege('authenticated', 'public.customers', 'select') and not has_table_privilege('anon', 'public.customers', 'select'));
end $$;
select * from results;
rollback;
