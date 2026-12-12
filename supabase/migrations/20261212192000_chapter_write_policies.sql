-- One read rule for chapters (creators already pass it through can_watch); writes split out.
drop policy "creators write their own chapters" on public.chapters;
create policy "creators add chapters" on public.chapters for insert to authenticated
  with check (exists (select 1 from public.recipes r where r.id = recipe_id and r.creator_id = (select auth.uid())));
create policy "creators edit chapters" on public.chapters for update to authenticated
  using (exists (select 1 from public.recipes r where r.id = recipe_id and r.creator_id = (select auth.uid())));
create policy "creators remove chapters" on public.chapters for delete to authenticated
  using (exists (select 1 from public.recipes r where r.id = recipe_id and r.creator_id = (select auth.uid())));
