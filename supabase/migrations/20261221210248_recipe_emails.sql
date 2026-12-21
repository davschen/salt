-- New-recipe emails (creator tools, task 4).

-- A fan's choice per creator; no row means yes.
create table public.email_prefs (
  person_id uuid not null references public.profiles (id) on delete cascade,
  creator_id uuid not null references public.profiles (id) on delete cascade,
  new_recipes boolean not null default true,
  primary key (person_id, creator_id)
);
alter table public.email_prefs enable row level security;
create policy "read your own" on public.email_prefs
  for select to authenticated using (person_id = (select auth.uid()));
create policy "add your own" on public.email_prefs
  for insert to authenticated with check (person_id = (select auth.uid()));
create policy "change your own" on public.email_prefs
  for update to authenticated using (person_id = (select auth.uid()))
  with check (person_id = (select auth.uid()));
grant select, insert, update (new_recipes) on public.email_prefs to authenticated;

-- The creator's default for the "Email this to my subscribers" toggle when publishing.
alter table public.profiles add column email_on_publish boolean not null default true;
grant update (email_on_publish) on public.profiles to authenticated;

-- One row per recipe that was emailed, so a recipe is never emailed twice. Server only.
create table public.recipe_emails (
  recipe_id uuid primary key references public.recipes (id) on delete cascade,
  sent_at timestamptz not null default now(),
  count int not null default 0
);
alter table public.recipe_emails enable row level security;
