-- Doors nobody uses, closed (the planner's check, 2026-12-26).

-- Videos are at Mux. The first bucket for them is empty: nobody writes there now, and nothing in it is public.
drop policy "creators upload their own videos" on storage.objects;
drop policy "creators delete their own videos" on storage.objects;
update storage.buckets set public = false where id = 'videos';
alter table public.recipes drop column video_path;

-- Row rules don't cover `truncate`, and the app needs none of these; from tables made later too.
revoke truncate, trigger, references, maintain on all tables in schema public from anon, authenticated;
alter default privileges in schema public
  revoke truncate, trigger, references, maintain on tables from anon, authenticated;

-- When a comment was written, whom it answers and whether it's taken down is the server's to say.
revoke insert on public.comments from authenticated;
grant insert (recipe_id, user_id, text, reply_to, at) on public.comments to authenticated;

-- What's between somebody and salt: only they get it. The columns close to everybody else once every
-- phone has the app that asks here.
create function public.my_terms() returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('fee_percent', fee_percent, 'fee_until', fee_until,
    'payouts_ready', payouts_ready, 'email_on_publish', email_on_publish)
  from public.profiles where id = (select auth.uid());
$$;
revoke execute on function public.my_terms() from public, anon;
grant execute on function public.my_terms() to authenticated;
