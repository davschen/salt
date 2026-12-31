-- A phone's notes say when each was, and are only its own. Every row should read ok = true.
begin;
select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true)
  from public.profiles order by created_at, id limit 1;
set local role authenticated;
insert into public.client_logs (kind, area, message, at, user_id)
  values ('info', 'when', 'kept', now() - interval '3 hours', auth.uid());
do $$
begin
  begin
    insert into public.client_logs (kind, area, message, at) values ('info', 'when', 'later', now() + interval '9 days');
    raise exception 'took a note from the future';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.client_logs (kind, area, message, user_id) values ('info', 'when', 'theirs', gen_random_uuid());
    raise exception 'took someone else''s note';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
select 'a note keeps its own time, nobody else''s and none to come' as step,
  count(*) = 1 and min(now() - at) = interval '3 hours' as ok from public.client_logs where area = 'when';
rollback;
