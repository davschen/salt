-- Search: recipe ids whose title, description or (visible) ingredient names match.
-- security invoker, so it only searches chapters the reader may see.
create function public.search_recipes(q text) returns setof uuid
language sql stable security invoker set search_path = '' as $$
  select r.id from public.recipes r
  where r.title ilike '%' || q || '%' or r.description ilike '%' || q || '%'
     or exists (
       select 1 from public.chapters c, jsonb_array_elements(c.ingredients) i
       where c.recipe_id = r.id and i ->> 'name' ilike '%' || q || '%'
     )
$$;
grant execute on function public.search_recipes(text) to anon, authenticated;

-- Videos until Mux: one public bucket, each creator writes only under their own folder.
-- Public means a paid recipe's file is readable by link; Mux signed playback closes that.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', true, 524288000, array['video/mp4', 'video/quicktime', 'video/webm']);

create policy "creators upload their own videos" on storage.objects for insert to authenticated
  with check (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "creators delete their own videos" on storage.objects for delete to authenticated
  using (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
