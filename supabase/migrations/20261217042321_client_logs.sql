-- What went wrong (or right) on someone's phone, for debugging problems that only show on a
-- device. The app writes; only the server and agents (SQL) read. Rows older than 30 days are
-- deleted by private.trim_client_logs on insert.
create table public.client_logs (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid default auth.uid(),
  kind text not null check (kind in ('error', 'info')),
  area text not null check (char_length(area) <= 60),
  message text not null check (char_length(message) <= 2000),
  detail jsonb,
  platform text check (char_length(platform) <= 40),
  app_version text check (char_length(app_version) <= 40)
);
alter table public.client_logs enable row level security;

create policy "signed-in people add their own logs" on public.client_logs
  for insert to authenticated with check (user_id = auth.uid());

grant insert (kind, area, message, detail, platform, app_version) on public.client_logs to authenticated;

create or replace function private.trim_client_logs() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.client_logs where at < now() - interval '30 days';
  return null;
end $$;

create trigger trim_client_logs after insert on public.client_logs
  for each statement execute function private.trim_client_logs();
