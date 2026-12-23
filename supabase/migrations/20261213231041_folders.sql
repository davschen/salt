-- Saves folders. Saving puts a recipe in All (the saves table); folders group saved recipes.
create table public.folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now()
);
create index folders_owner on public.folders (owner_id, created_at);

create table public.folder_items (
  folder_id uuid not null references public.folders (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (folder_id, recipe_id)
);
create index folder_items_recipe on public.folder_items (recipe_id);

alter table public.folders enable row level security;
alter table public.folder_items enable row level security;

create policy "your folders" on public.folders for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "your folders' recipes" on public.folder_items for all to authenticated
  using (exists (select 1 from public.folders f where f.id = folder_id and f.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.folders f where f.id = folder_id and f.owner_id = (select auth.uid())));

grant select, insert, delete on public.folders, public.folder_items to authenticated;
grant update (name) on public.folders to authenticated;

-- Unsaving a recipe takes it out of every folder too.
create function private.unsave_from_folders() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.folder_items i using public.folders f
  where i.folder_id = f.id and f.owner_id = old.user_id and i.recipe_id = old.recipe_id;
  return null;
end $$;
create trigger unsave_from_folders after delete on public.saves
  for each row execute function private.unsave_from_folders();
