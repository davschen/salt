-- When a planned recipe should be ready, if not at its meal's usual time (null).
alter table public.calendar_entries add column ready_at timestamptz;
grant update (ready_at) on public.calendar_entries to authenticated;
