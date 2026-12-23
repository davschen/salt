-- Renaming a collection: its owner may change its name (the "your folders" policy already limits rows to the owner).
grant update (name) on public.folders to authenticated;
