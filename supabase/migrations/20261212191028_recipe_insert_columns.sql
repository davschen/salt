-- Creators can't set counters, picks or demo on a new recipe.
revoke insert on public.recipes from authenticated;
grant insert (creator_id, title, description, access, serves, intro, video_path, duration, hue) on public.recipes to authenticated;
