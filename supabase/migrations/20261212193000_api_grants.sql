-- Table privileges for the app's roles. Row access is still decided by the RLS policies.
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.recipes, public.chapters, public.comments, public.cooks to anon, authenticated;
grant update (name, bio, price_cents, photo_url) on public.profiles to authenticated;
grant insert, delete on public.recipes to authenticated;
grant update (title, description, access, serves, intro, video_path, duration, hue) on public.recipes to authenticated;
grant insert, update, delete on public.chapters to authenticated;
grant select, insert, delete on public.likes, public.saves, public.follows to authenticated;
grant select on public.subscriptions to authenticated;
grant insert, delete on public.comments to authenticated;
grant insert on public.cooks to authenticated;
