-- Notifications, replies and restoring, inside a transaction that rolls back.
-- Every row should read ok = true.
begin;
alter table public.recipes alter column video_ready_at set default now();
create temp table results (step text, ok boolean) on commit drop;
grant all on results to anon, authenticated;
create function pg_temp.be(who uuid) returns void language plpgsql as $$ begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.fails(what text) returns text language plpgsql as $$ begin
  execute what; return 'worked'; exception when others then return sqlerrm; end $$;
do $$
declare
  ids uuid[] := array(select id from public.profiles where not demo order by created_at, id limit 3);
  maker uuid := ids[1]; fan uuid := ids[2]; other uuid := ids[3];
  rec uuid; com uuid; deep uuid; sent jsonb;
begin
  delete from private.owners; insert into private.owners values (maker);
  delete from public.news; delete from public.follows; delete from public.subscriptions;
  insert into public.recipes (creator_id, title, duration) values (maker, 'News test', 30) returning id into rec;
  insert into public.follows (follower_id, creator_id) values (fan, maker), (other, maker);
  insert into public.subscriptions (fan_id, creator_id, plan) values (fan, maker, 'month');
  perform public.announce_recipe(rec);
  perform public.announce_recipe(rec);

  perform pg_temp.be(fan);
  insert into results values ('a new recipe, once for someone who follows and pays', jsonb_array_length(public.my_news()) = 1
    and public.my_news() -> 0 ->> 'kind' = 'recipe' and public.my_news() -> 0 -> 'recipe' ->> 'title' = 'News test' and public.has_news());
  perform public.mark_news_seen();
  insert into results values ('seen: no dot, still listed', not public.has_news() and jsonb_array_length(public.my_news()) = 1);
  insert into results values ('nobody makes news up, sends it or reads it raw',
    pg_temp.fails(format('select public.announce_recipe(%L)', rec)) like 'permission denied%'
    and pg_temp.fails('select public.claim_news()') like 'permission denied%'
    and pg_temp.fails('select * from public.news') like 'permission denied%'
    and pg_temp.fails('select * from public.push_tokens') like 'permission denied%');
  insert into public.news_off (person_id, kind) values (fan, 'recipe');
  insert into results values ('a kind turned off isn''t listed', public.my_news() = '[]' and public.my_safety() -> 'newsOff' = '["recipe"]');
  delete from public.news_off;
  insert into public.news_quiet (person_id, creator_id) values (fan, maker);
  insert into results values ('nor a person turned off', public.my_news() = '[]');
  delete from public.news_quiet;
  insert into results values ('you can''t turn off someone else''s', pg_temp.fails(format(
    'insert into public.news_off (person_id, kind) values (%L, ''reply'')', other)) like '%row-level security%');

  insert into public.comments (recipe_id, user_id, text) values (rec, fan, 'How long?') returning id into com;
  perform pg_temp.be(other);
  insert into public.comments (recipe_id, user_id, text, reply_to) values (rec, other, 'Ten minutes', com) returning id into deep;
  perform pg_temp.be(fan);
  insert into results values ('a reply tells who was replied to', exists (
    select 1 from jsonb_array_elements(public.my_news()) n
    where n ->> 'kind' = 'reply' and n ->> 'text' = 'Ten minutes' and n ->> 'commentId' = deep::text));
  insert into public.comments (recipe_id, user_id, text, reply_to, answers) values (rec, fan, 'Thanks', deep, maker) returning id into deep;
  insert into results values ('a reply to a reply answers the same comment', (select reply_to = com and answers = other from public.comments where id = deep));
  insert into public.comments (recipe_id, user_id, text, reply_to) values (rec, fan, 'Also', com);
  insert into results values ('not told about your own', jsonb_array_length(public.my_news()) = 2);

  perform public.save_push_token('ExponentPushToken[abc]');
  perform pg_temp.be(maker);
  insert into results values ('a new subscriber tells the creator', exists (
    select 1 from jsonb_array_elements(public.my_news()) n
    where n ->> 'kind' = 'subscriber' and n -> 'person' ->> 'id' = fan::text));
  execute 'reset role';
  insert into public.subscriptions (fan_id, creator_id, plan) values (other, maker, 'month');
  insert into public.blocks values (other, maker);
  sent := public.claim_news();
  insert into results values ('sent once, with the phone it goes to, and not to or about anyone blocked',
    (select count(*) = 1 from jsonb_array_elements(sent) s where s ->> 'person' = fan::text and s ->> 'kind' = 'reply' and s -> 'tokens' = '["ExponentPushToken[abc]"]')
    and not exists (select 1 from jsonb_array_elements(sent) s where s ->> 'person' = other::text and s ->> 'kind' = 'recipe')
    and public.claim_news() = '[]');
  delete from public.blocks;
  perform pg_temp.be(maker);
  insert into results values ('two on a day come as one', (select count(*) = 1 and bool_and((n ->> 'others')::int = 1)
    from jsonb_array_elements(public.my_news()) n where n ->> 'kind' = 'subscriber'));
  insert into results values ('a comment on their recipe tells the creator, a reply only who''s answered', (select count(*) = 1
    from jsonb_array_elements(public.my_news()) n where n ->> 'kind' = 'comment' and n ->> 'text' = 'How long?'));
  insert into results values ('and there''s nothing before it', public.my_news((public.my_news() -> 0 ->> 'at')::timestamptz) = '[]');
  perform pg_temp.be(other);
  perform public.save_push_token('ExponentPushToken[abc]');
  perform pg_temp.be(fan);
  perform public.forget_push_token('ExponentPushToken[abc]');
  execute 'reset role';
  insert into results values ('a phone belongs to who signed in last', (select person_id = other from public.push_tokens));

  perform pg_temp.be(fan);
  perform public.send_report('recipe', rec, 'It’s spam');
  perform pg_temp.be(maker);
  perform public.settle_report('recipe', rec, 'takeDown');
  insert into results values ('listed as taken down, with when', (select count(*) = 1 and bool_and(r ->> 'settledAt' is not null)
    from jsonb_array_elements(public.taken_down()) r where r ->> 'id' = rec::text));
  perform pg_temp.be(fan);
  insert into results values ('its news goes too', not exists (select 1 from jsonb_array_elements(public.my_news()) n where n ->> 'kind' = 'recipe'));
  insert into results values ('only the owner sees that list', pg_temp.fails('select public.taken_down()') like 'Only salt%');
  perform pg_temp.be(maker);
  perform public.settle_report('recipe', rec, 'restore');
  insert into results values ('restored, its reports staying closed', not exists (
    select 1 from jsonb_array_elements(public.taken_down() || public.open_reports()) r where r ->> 'id' = rec::text));
  execute 'reset role';
end $$;
select * from results;
rollback;
