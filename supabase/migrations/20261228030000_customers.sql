-- One person can be several customers at Stripe: who pays on the web is a new one each time, and Stripe can't move a
-- subscription to another. `billing.stripe_customer_id` stays the one the app pays with; here are all of them.
create table public.customers (
  id text primary key,
  profile_id uuid not null references public.profiles on delete cascade,
  made_at timestamptz not null default now()
);
create index customers_profile on public.customers (profile_id);
alter table public.customers enable row level security;
revoke all on public.customers from anon, authenticated;
insert into public.customers (id, profile_id)
  select stripe_customer_id, profile_id from public.billing where stripe_customer_id is not null;

create function private.keep_customer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.stripe_customer_id is not null then
    insert into public.customers (id, profile_id) values (new.stripe_customer_id, new.profile_id) on conflict do nothing;
  end if;
  return new;
end $$;
revoke execute on function private.keep_customer() from public;
create trigger keep_customer after insert or update of stripe_customer_id on public.billing
  for each row execute function private.keep_customer();
