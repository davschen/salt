-- A phone without a connection keeps its notes and sends them later (src/data/log.ts), so it says when each was.
-- Not from the future: those would never be cleared away.
grant insert (at, user_id) on public.client_logs to authenticated;
alter policy "signed-in people add their own logs" on public.client_logs
  with check (user_id = (select auth.uid()) and at <= now() + interval '1 day');
