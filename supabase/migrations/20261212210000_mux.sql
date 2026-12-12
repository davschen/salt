-- Videos on Mux. Only the server writes these (no column grants to app users).
alter table public.recipes add column mux_asset_id text, add column mux_playback_id text;

-- Which of these recipes the caller may watch in full (free, their own, or subscribed).
create function public.watchable(ids uuid[]) returns setof uuid
language sql stable security invoker set search_path = '' as $$
  select id from unnest(ids) as id where private.can_watch(id)
$$;
grant execute on function public.watchable(uuid[]) to anon, authenticated;
