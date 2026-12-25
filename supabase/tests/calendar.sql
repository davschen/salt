-- The starts someone chose on their calendar, inside a transaction that rolls back. Every row should read ok = true.
begin;
create temp table results (step text, ok boolean) on commit drop;
grant all on results to authenticated;
do $$
declare
  me uuid := (select id from public.profiles where not demo order by created_at, id limit 1);
  rec uuid; mine uuid; wrong text;
begin
  insert into public.recipes (creator_id, title, duration, access, video_ready_at)
    values (me, 'Planned', 30, 'free', now()) returning id into rec;
  perform set_config('request.jwt.claims', json_build_object('sub', me, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.calendar_entries (recipe_id, day) values (rec, current_date + 1) returning id into mine;
  update public.calendar_entries set begins = '{"1": 1200}', ready_at = now() where id = mine;
  insert into results values ('keeps the starts you chose', (select begins ->> '1' = '1200' from public.calendar_entries where id = mine));
  begin
    update public.calendar_entries set begins = '[1]' where id = mine;
    wrong := 'worked';
  exception when check_violation then wrong := 'refused'; end;
  insert into results values ('and nothing else', wrong = 'refused');
  reset role;
end $$;
select * from results;
rollback;
