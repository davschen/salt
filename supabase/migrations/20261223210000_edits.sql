-- What salt's owner changes in Salt's recipes, beside Salt's own first version, to learn from.
-- Only for whoever runs salt, and only the server reads it. A row goes with its draft or recipe.
create table private.edits (
  person_id uuid not null references public.profiles (id) on delete cascade,
  -- The draft's id on the phone, or 'post-' and the recipe's id.
  key text not null check (char_length(key) between 1 and 80),
  recipe_id uuid references public.recipes (id) on delete cascade,
  at timestamptz not null default now(),
  -- { first, now, did, heard, looked, raw, duration }; `first` is null when it wasn't kept.
  what jsonb not null check (octet_length(what::text) < 3000000),
  primary key (person_id, key)
);
create index edits_recipe on private.edits (recipe_id);
alter table private.edits enable row level security;

-- Adds to what's there: a posted recipe's edits join what its draft began.
create function public.keep_edits(key text, what jsonb, recipe uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  mine text := keep_edits.key;
begin
  if not private.is_owner() then return; end if;
  if recipe is not null then
    if not exists (select 1 from public.recipes r where r.id = recipe and r.creator_id = auth.uid()) then return; end if;
    select e.key into mine from private.edits e
      where e.person_id = auth.uid() and e.recipe_id = recipe
      union all select keep_edits.key limit 1;
  end if;
  insert into private.edits as e (person_id, key, recipe_id, what)
    values (auth.uid(), mine, recipe, keep_edits.what)
    on conflict on constraint edits_pkey do update set
      what = e.what || excluded.what, recipe_id = coalesce(excluded.recipe_id, e.recipe_id), at = now();
end $$;

create function public.forget_edits(key text) returns void
language sql security definer set search_path = '' as $$
  delete from private.edits e where e.person_id = auth.uid() and e.key = forget_edits.key and e.recipe_id is null
$$;
revoke execute on function public.keep_edits, public.forget_edits from public, anon;
grant execute on function public.keep_edits, public.forget_edits to authenticated;
