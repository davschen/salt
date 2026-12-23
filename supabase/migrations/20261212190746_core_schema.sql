-- salt core schema: people, recipes and their chapters, and what people do with them.
-- Access rules (RLS) live next to each table. The database enforces who can read paid steps.

-- People. Real people's profile id equals their auth user id (created by trigger on sign-up).
-- Demo creators and demo cooks have profiles without auth users (demo = true).
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  bio text not null default '' check (char_length(bio) <= 300),
  price_cents int not null default 500 check (price_cents between 100 and 10000),
  photo_url text,
  subscribers_count int not null default 0,
  demo boolean not null default false,
  created_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1)));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Recipes: the overview (title, description, creator) is public; steps live in chapters.
create type public.access as enum ('free', 'paid');

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 500),
  access public.access not null default 'free',
  pick boolean not null default false,
  serves int not null default 4 check (serves between 1 and 50),
  intro boolean not null default true,
  -- Storage path of the uploaded video until Mux; null for demo recipes (sample stand-in).
  video_path text,
  duration real not null check (duration > 0),
  hue int not null default 0,
  likes_count int not null default 0,
  saves_count int not null default 0,
  cooks_count int not null default 0,
  demo boolean not null default false,
  posted_at timestamptz not null default now()
);
create index recipes_posted_at on public.recipes (posted_at desc);
create index recipes_creator on public.recipes (creator_id);

-- Chapter 0 is the intro when recipes.intro is true. Ingredients: [{ qty, unit, name }].
create table public.chapters (
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  position int not null check (position >= 0),
  start real not null check (start >= 0),
  text text not null default '' check (char_length(text) <= 500),
  ingredients jsonb not null default '[]' check (jsonb_typeof(ingredients) = 'array'),
  primary key (recipe_id, position)
);

create table public.likes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

create table public.saves (
  user_id uuid not null references public.profiles (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);
create index saves_recipe on public.saves (recipe_id);
create index likes_recipe on public.likes (recipe_id);

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  creator_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, creator_id),
  check (follower_id <> creator_id)
);
create index follows_creator on public.follows (creator_id);

-- Written only by server functions (pretend checkout today, Stripe webhooks later).
create table public.subscriptions (
  fan_id uuid not null references public.profiles (id) on delete cascade,
  creator_id uuid not null references public.profiles (id) on delete cascade,
  plan text not null check (plan in ('month', 'year')),
  -- true while payments are pretend; Stripe-backed rows are false.
  sample boolean not null default true,
  started_at timestamptz not null default now(),
  primary key (fan_id, creator_id),
  check (fan_id <> creator_id)
);
create index subscriptions_creator on public.subscriptions (creator_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  text text not null check (char_length(text) between 1 and 300),
  created_at timestamptz not null default now()
);
create index comments_recipe on public.comments (recipe_id, created_at);

-- Finishing cook mode. One per person per recipe; photo marks an "I made this" photo.
create table public.cooks (
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  photo boolean not null default false,
  cooked_at timestamptz not null default now(),
  primary key (recipe_id, user_id)
);

-- Counters kept by triggers, so reads never count rows the reader may not see.
create function public.bump_count() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  delta int := case when tg_op = 'INSERT' then 1 else -1 end;
  row_ record;
begin
  if tg_op = 'INSERT' then row_ := new; else row_ := old; end if;
  if tg_table_name = 'likes' then
    update public.recipes set likes_count = likes_count + delta where id = row_.recipe_id;
  elsif tg_table_name = 'saves' then
    update public.recipes set saves_count = saves_count + delta where id = row_.recipe_id;
  elsif tg_table_name = 'cooks' then
    update public.recipes set cooks_count = cooks_count + delta where id = row_.recipe_id;
  elsif tg_table_name = 'subscriptions' then
    update public.profiles set subscribers_count = subscribers_count + delta where id = row_.creator_id;
  end if;
  return null;
end $$;

create trigger likes_count after insert or delete on public.likes for each row execute function public.bump_count();
create trigger saves_count after insert or delete on public.saves for each row execute function public.bump_count();
create trigger cooks_count after insert or delete on public.cooks for each row execute function public.bump_count();
create trigger subscribers_count after insert or delete on public.subscriptions for each row execute function public.bump_count();

-- Who may see a recipe's steps beyond the intro: free recipes, the creator, and subscribers.
create function public.can_watch(recipe uuid) returns boolean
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
      )
  )
$$;

-- Access rules ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.recipes enable row level security;
alter table public.chapters enable row level security;
alter table public.likes enable row level security;
alter table public.saves enable row level security;
alter table public.follows enable row level security;
alter table public.subscriptions enable row level security;
alter table public.comments enable row level security;
alter table public.cooks enable row level security;

create policy "profiles are public" on public.profiles for select using (true);
create policy "you edit your own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()) and demo = false);

create policy "recipe overviews are public" on public.recipes for select using (true);
create policy "creators post their own recipes" on public.recipes for insert to authenticated
  with check (creator_id = (select auth.uid()) and pick = false and demo = false);
create policy "creators edit their own recipes" on public.recipes for update to authenticated
  using (creator_id = (select auth.uid())) with check (creator_id = (select auth.uid()));
create policy "creators delete their own recipes" on public.recipes for delete to authenticated
  using (creator_id = (select auth.uid()));
-- Salt picks and counters are set by the owner and triggers only.
revoke update (pick, demo, likes_count, saves_count, cooks_count) on public.recipes from authenticated, anon;
revoke update (subscribers_count, demo) on public.profiles from authenticated, anon;

create policy "the intro is free; other steps need access" on public.chapters for select
  using (position = 0 or public.can_watch(recipe_id));
create policy "creators write their own chapters" on public.chapters for all to authenticated
  using (exists (select 1 from public.recipes r where r.id = recipe_id and r.creator_id = (select auth.uid())))
  with check (exists (select 1 from public.recipes r where r.id = recipe_id and r.creator_id = (select auth.uid())));

create policy "your likes" on public.likes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "your saves" on public.saves for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "your follows" on public.follows for all to authenticated
  using (follower_id = (select auth.uid())) with check (follower_id = (select auth.uid()));

create policy "fans and creators see their subscriptions" on public.subscriptions for select to authenticated
  using (fan_id = (select auth.uid()) or creator_id = (select auth.uid()));

create policy "comments are public" on public.comments for select using (true);
create policy "you post as yourself" on public.comments for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "you delete your own comments" on public.comments for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "who cooked it is public" on public.cooks for select using (true);
create policy "you record your own cooks" on public.cooks for insert to authenticated
  with check (user_id = (select auth.uid()));
