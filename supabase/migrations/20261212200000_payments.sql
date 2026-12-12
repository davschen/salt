-- Payments. Stripe ids live in tables only server functions (secret key) can touch:
-- access rules on, no policies, no grants to app users.
alter table public.profiles add column payouts_ready boolean not null default false;
revoke update (payouts_ready) on public.profiles from authenticated, anon;

create table public.billing (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  stripe_customer_id text unique,
  stripe_account_id text unique,
  stripe_product_id text,
  -- Prices for the creator's current price_cents; replaced when the price changes.
  price_cents int,
  stripe_price_month text,
  stripe_price_year text
);

alter table public.subscriptions
  add column stripe_subscription_id text unique,
  add column status text,
  add column current_period_end timestamptz,
  add column cancel_at_period_end boolean not null default false;

-- Webhook events already applied, so duplicates are ignored.
create table public.stripe_events (id text primary key, processed_at timestamptz not null default now());

-- Paid recipes need payouts set up (checked by the database, not just the app).
drop policy "creators post their own recipes" on public.recipes;
create policy "creators post their own recipes" on public.recipes for insert to authenticated
  with check (
    creator_id = (select auth.uid())
    and (access = 'free' or exists (
      select 1 from public.profiles p where p.id = (select auth.uid()) and p.payouts_ready))
  );
drop policy "creators edit their own recipes" on public.recipes;
create policy "creators edit their own recipes" on public.recipes for update to authenticated
  using (creator_id = (select auth.uid()))
  with check (
    creator_id = (select auth.uid())
    and (access = 'free' or exists (
      select 1 from public.profiles p where p.id = (select auth.uid()) and p.payouts_ready))
  );

alter table public.billing enable row level security;
alter table public.stripe_events enable row level security;
revoke all on public.billing, public.stripe_events from anon, authenticated;
grant select, insert, update, delete on public.billing, public.stripe_events to service_role;
