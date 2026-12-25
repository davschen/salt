-- A schedule is a calendar entry: with when it's ready, the starts someone chose for it, in minutes after
-- midnight by the step a part of the recipe begins with ({"1": 1200}). Null: Salt's.
alter table public.calendar_entries add column begins jsonb
  check (jsonb_typeof(begins) = 'object' and pg_column_size(begins) < 2000);
grant update (begins) on public.calendar_entries to authenticated;
