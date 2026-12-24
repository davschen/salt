-- Comments on a step, inside a transaction that rolls back. Every row should read ok = true.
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
create function pg_temp.one(rec uuid, comment uuid) returns jsonb language sql as $$
  select c from jsonb_array_elements(public.comments_on(rec)) c where c ->> 'id' = comment::text $$;
-- Whether someone can get at the words any way there is.
create function pg_temp.reads(who uuid, rec uuid, comment uuid, words text) returns boolean language plpgsql as $$
declare said boolean; begin
  perform pg_temp.be(who);
  said := position(words in public.comments_on(rec)::text) > 0
    or pg_temp.fails(format('select text from public.comments where id = %L', comment)) = 'worked'
    or pg_temp.fails(format('select * from public.comments where id = %L', comment)) = 'worked'
    or pg_temp.fails(format('select 1 from public.comments where id = %L and text like %L', comment, '%')) = 'worked'
    or (who is not null and position(words in public.my_news()::text) > 0);
  execute 'reset role';
  return said;
end $$;
do $$
declare
  ids uuid[] := array(select id from public.profiles where not demo order by created_at, id limit 3);
  maker uuid := ids[1]; fan uuid := ids[2]; payer uuid := ids[3];
  rec uuid; ask uuid; answer uuid; whole uuid; mine uuid; sent jsonb;
begin
  delete from public.subscriptions; delete from public.linked_memberships; delete from public.news;
  insert into public.recipes (creator_id, title, duration, access, intro, video_ready_at)
    values (maker, 'Paid', 30, 'paid', true, now()) returning id into rec;
  insert into public.chapters (recipe_id, position, start, text) values (rec, 0, 0, 'Hi'), (rec, 1, 5, 'Mix'), (rec, 2, 15, 'Bake');
  insert into public.subscriptions (fan_id, creator_id, plan) values (payer, maker, 'month');
  delete from public.news;

  perform pg_temp.be(fan);
  insert into results values ('who doesn''t subscribe can''t write on a step', pg_temp.fails(format(
    'insert into public.comments (recipe_id, user_id, text, at) values (%L, %L, ''Hm'', 20)', rec, fan)) like '%row-level security%');
  insert into public.comments (recipe_id, user_id, text) values (rec, fan, 'Looks good');
  select id into whole from public.comments where recipe_id = rec;
  insert into results values ('but can about the whole recipe', pg_temp.one(rec, whole) ->> 'text' = 'Looks good'
    and pg_temp.one(rec, whole) -> 'step' = 'null');
  perform pg_temp.be(payer);
  insert into public.comments (recipe_id, user_id, text, at) values (rec, payer, 'How hot?', 20);
  select id into ask from public.comments where recipe_id = rec and at = 20;
  insert into results values ('a subscriber can', pg_temp.one(rec, ask) @> '{"step": 2, "moment": 20, "text": "How hot?"}');
  perform pg_temp.be(fan);
  insert into results values ('nor answer there, whatever moment they say', pg_temp.fails(format(
    'insert into public.comments (recipe_id, user_id, text, reply_to) values (%L, %L, ''Hm'', %L)', rec, fan, ask)) like '%row-level security%');
  insert into results values ('they do read the question', pg_temp.one(rec, ask) ->> 'text' = 'How hot?');

  perform pg_temp.be(maker);
  insert into results values ('its creator hears of both, and where', (select count(*) = 2 from jsonb_array_elements(public.my_news()) n where n ->> 'kind' = 'comment')
    and exists (select 1 from jsonb_array_elements(public.my_news()) n where n ->> 'commentId' = ask::text and n -> 'step' = '2' and n ->> 'text' = 'How hot?'));
  insert into public.comments (recipe_id, user_id, text, reply_to, at) values (rec, maker, 'Secret 220', ask, 3);
  insert into public.comments (recipe_id, user_id, text, reply_to) values (rec, maker, 'Secret thanks', whole);
  execute 'reset role';
  select id into answer from public.comments where reply_to = ask;
  select id into mine from public.comments where reply_to = whole;
  insert into results values ('an answer goes with its question', (select at = 20 from public.comments where id = answer));
  insert into results values ('a subscriber reads it', pg_temp.reads(payer, rec, answer, 'Secret 220') and pg_temp.reads(maker, rec, answer, 'Secret 220'));
  insert into results values ('nobody else does, any way',
    not pg_temp.reads(fan, rec, answer, 'Secret') and not pg_temp.reads(null, rec, answer, 'Secret'));
  perform pg_temp.be(fan);
  insert into results values ('they learn it''s there', pg_temp.one(rec, answer) ->> 'userId' = maker::text and pg_temp.one(rec, answer) -> 'text' = 'null');
  insert into results values ('also when it''s them who was answered', exists (
    select 1 from jsonb_array_elements(public.my_news()) n where n ->> 'commentId' = mine::text and n -> 'text' = 'null'));
  execute 'reset role';
  sent := public.claim_news();
  insert into results values ('and so does their phone', (select s -> 'text' = 'null' from jsonb_array_elements(sent) s where s ->> 'commentId' = mine::text)
    and (select s ->> 'text' = 'Secret 220' from jsonb_array_elements(sent) s where s ->> 'commentId' = answer::text));

  insert into public.linked_memberships (creator_id, email, expires_at) select maker, lower(email), now() + interval '1 day' from auth.users where id = fan;
  insert into results values ('linked from Substack: they read it', pg_temp.reads(fan, rec, answer, 'Secret 220'));
  delete from public.linked_memberships;
  delete from public.subscriptions;
  insert into results values ('once a subscription has ended: locked', not pg_temp.reads(payer, rec, answer, 'Secret'));
  update public.recipes set access = 'free' where id = rec;
  insert into results values ('on a free recipe everyone reads it', pg_temp.reads(null, rec, answer, 'Secret 220'));

  -- Its step is where the moment is now.
  delete from public.chapters where recipe_id = rec and position = 1;
  update public.chapters set position = 1 where recipe_id = rec and position = 2;
  insert into results values ('steps joined: it''s on the one that has it now', (select private.step_at(rec, 20) = 1));
  perform pg_temp.be(fan);
  insert into public.comments (recipe_id, user_id, text, at) values (rec, fan, 'Past the end', 99);
  insert into results values ('on a free recipe anyone writes, inside the video', (select max(at) = 30 from public.comments where user_id = fan));
  execute 'reset role';
end $$;
select * from results;
rollback;
