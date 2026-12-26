-- Nobody's video goes to an AI company before they said yes (the owner, and Apple's guideline 5.1.2(i)).
-- When somebody did, once. Only they get to know, with `my_terms`; the server functions ask `may_read`.
create table private.ai_yes (
  person_id uuid primary key references public.profiles (id) on delete cascade,
  at timestamptz not null default now()
);
alter table private.ai_yes enable row level security;

create function public.say_ai_yes() returns void
  language sql security definer set search_path = '' as $$
  insert into private.ai_yes (person_id) select id from public.profiles where id = (select auth.uid())
    on conflict do nothing;
$$;
revoke execute on function public.say_ai_yes() from public, anon;
grant execute on function public.say_ai_yes() to authenticated;

create function public.may_read(person uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.ai_yes where person_id = person);
$$;
revoke execute on function public.may_read(uuid) from public, anon, authenticated;
grant execute on function public.may_read(uuid) to service_role;

create or replace function public.my_terms() returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('fee_percent', fee_percent, 'fee_until', fee_until,
    'payouts_ready', payouts_ready, 'email_on_publish', email_on_publish, 'ai_yes', public.may_read(id))
  from public.profiles where id = (select auth.uid());
$$;
