-- The web page says whose video it is, as the app does: some licences ask for it.
create or replace function public.link_page(wanted text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case
    when p.link <> l.link then jsonb_build_object('moved', p.link)
    else jsonb_build_object('name', p.name, 'bio', p.bio, 'photo', p.photo_url, 'recipes', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'paid', r.access = 'paid', 'credit', r.credit) order by r.posted_at desc)
      from (select * from public.recipes r where r.creator_id = p.id and r.video_ready_at is not null
        and r.taken_down_at is null order by r.posted_at desc limit 60) r), '[]'))
  end
  from private.links l join public.profiles p on p.id = l.person_id
  where l.link = lower(wanted) and p.suspended_at is null and private.page_open(p)
$$;
