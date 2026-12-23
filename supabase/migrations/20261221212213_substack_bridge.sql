-- Substack paying-fan import, a 90-day bridge (creator tools, task 5). A creator uploads their
-- Substack paid subscriber list; a fan signed in to salt with one of those (verified) emails
-- can open that creator's paid recipes free until the bridge ends.

-- When each creator's bridge started and ends: 90 days from their first import, never extended.
create table public.substack_bridges (
  creator_id uuid primary key references public.profiles (id) on delete cascade,
  first_import_at timestamptz not null default now(),
  expires_at timestamptz not null
);
alter table public.substack_bridges enable row level security;
create policy "creators read their own" on public.substack_bridges
  for select to authenticated using (creator_id = (select auth.uid()));
grant select on public.substack_bridges to authenticated;

-- The imported paying fans, by email (stored lowercase). Written only by the import function.
create table public.linked_memberships (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles (id) on delete cascade,
  email text not null check (email = lower(email) and email like '%@%'),
  source text not null default 'substack' check (source in ('substack')),
  imported_at timestamptz not null default now(),
  expires_at timestamptz not null,
  unique (creator_id, email)
);
alter table public.linked_memberships enable row level security;
create policy "creators read their own" on public.linked_memberships
  for select to authenticated using (creator_id = (select auth.uid()));
grant select on public.linked_memberships to authenticated;

-- Is the caller a linked fan of this creator right now: a row for their verified email that
-- hasn't expired.
create function private.linked_to(creator uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from auth.users u
    join public.linked_memberships m on m.email = lower(u.email)
    where u.id = (select auth.uid())
      and u.email_confirmed_at is not null
      and m.creator_id = creator
      and m.expires_at > now()
  )
$$;
revoke execute on function private.linked_to(uuid) from public;
grant execute on function private.linked_to(uuid) to anon, authenticated;

-- Paid access: free, yours, subscribed, or linked through the bridge.
create or replace function private.can_watch(recipe uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.recipes r
    where r.id = recipe
      and (
        r.access = 'free'
        or r.creator_id = (select auth.uid())
        or exists (
          select 1 from public.subscriptions s
          where s.creator_id = r.creator_id and s.fan_id = (select auth.uid())
        )
        or private.linked_to(r.creator_id)
      )
  )
$$;

-- The caller's own bridges (which creators, until when), so the app can show and unlock them.
create function public.my_linked_memberships()
returns table (creator_id uuid, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.creator_id, m.expires_at
  from auth.users u
  join public.linked_memberships m on m.email = lower(u.email)
  where u.id = (select auth.uid())
    and u.email_confirmed_at is not null
    and m.expires_at > now()
$$;
revoke execute on function public.my_linked_memberships() from public, anon;
grant execute on function public.my_linked_memberships() to authenticated;

-- For the import's counts: how many of these emails have a salt account. Server only.
create function public.count_accounts(emails text[]) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from auth.users where lower(email) = any (emails)
$$;
revoke execute on function public.count_accounts(text[]) from public, anon, authenticated;
grant execute on function public.count_accounts(text[]) to service_role;
