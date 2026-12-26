-- Tries at the reviewer's way in (the `review` server function): 20 a day from everybody together.
create table private.review_tries (day date primary key default current_date, times int not null default 1);
alter table private.review_tries enable row level security;

create function public.review_try() returns boolean
  language sql security definer set search_path = '' as $$
  insert into private.review_tries as t default values
    on conflict (day) do update set times = t.times + 1
  returning times <= 20;
$$;
create function public.runs_salt(person uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.owners where id = person);
$$;
revoke execute on function public.review_try(), public.runs_salt(uuid) from public, anon, authenticated;
grant execute on function public.review_try(), public.runs_salt(uuid) to service_role;

-- What still has to happen in the database before salt goes to Apple. Nothing left: no rows.
create function private.not_ready() returns table (what text)
  language sql stable security definer set search_path = '' as $$
  select count(*) || ' sample people are still there: delete from public.profiles where demo'
    from public.profiles where demo having count(*) > 0
  union all
  select count(*) || ' recipes of the owner''s are still there: only his own videos may stay'
    from public.recipes r join private.owners o on o.id = r.creator_id having count(*) > 0
  union all
  select 'Nobody has a page on the web yet (private.page_open)'
    where not exists (select 1 from public.profiles p where private.page_open(p))
  union all
  select 'There is no free recipe to watch' where not exists (
    select 1 from public.recipes r join public.profiles p on p.id = r.creator_id
    where r.access = 'free' and r.video_ready_at is not null and r.taken_down_at is null and not p.demo)
  union all
  select 'There is no paid recipe to unlock' where not exists (
    select 1 from public.recipes r join public.profiles p on p.id = r.creator_id
    where r.access = 'paid' and r.video_ready_at is not null and r.taken_down_at is null and not p.demo)
  union all
  select 'Reports wait for an answer' where private.gathered_reports(false) <> '[]';
$$;
revoke execute on function private.not_ready() from public;
