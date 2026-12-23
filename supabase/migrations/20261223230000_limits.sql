-- How often one account may have salt pay for something in a day (UTC): far above what anyone
-- making recipes needs, so that one person can't run up the bill. What they'd cost at worst is in
-- docs/limits.md. Change a number here (a new migration) and there.
create table private.usage (
  person_id uuid not null references public.profiles (id) on delete cascade,
  day date not null default current_date,
  what text not null,
  times int not null default 1,
  primary key (person_id, day, what)
);
alter table private.usage enable row level security;
create table private.limits (what text primary key, times int not null check (times > 0));
alter table private.limits enable row level security;
insert into private.limits values
  ('upload', 60), ('split', 100), ('hear', 60), ('look', 600), ('recipe', 100), ('rework', 300), ('timing', 300);

-- Counts one, and says whether it's still allowed. Something without a limit always is.
create function public.use_up(person uuid, what text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  now_ int;
begin
  insert into private.usage as u (person_id, what) values (person, use_up.what)
    on conflict on constraint usage_pkey do update set times = u.times + 1
    returning times into now_;
  -- Yesterday's are of no use to anyone.
  if now_ = 1 then delete from private.usage u where u.person_id = person and u.day < current_date - 7; end if;
  return now_ <= coalesce((select l.times from private.limits l where l.what = use_up.what), now_);
end $$;
revoke execute on function public.use_up(uuid, text) from public, anon, authenticated;
grant execute on function public.use_up(uuid, text) to service_role;
