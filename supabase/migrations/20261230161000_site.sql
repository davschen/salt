-- The website's own files (web/site), put there by the deploy: the front page's clips, the player, Salt's icon. Anybody reads them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site', 'site', true, 20971520, array['video/mp4', 'image/png', 'text/javascript'])
on conflict (id) do nothing;
