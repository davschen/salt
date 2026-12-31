-- Creators' pages on the web are open (owner, 2026-12-27: "Make creator web pages functional"). His own test recipes are made from
-- other people's videos: they stay off the web, whole, for everybody who isn't signed in.

-- An owner's recipes that may be on the web, because the video is his own: insert into private.on_web values ('recipe id');
create table private.on_web (
  recipe_id uuid primary key references public.recipes on delete cascade,
  added_at timestamptz not null default now()
);
alter table private.on_web enable row level security;

create function private.kept_in(recipe uuid, creator uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.owners o where o.id = creator)
    and not exists (select 1 from private.on_web w where w.recipe_id = recipe);
$$;
revoke execute on function private.kept_in(uuid, uuid) from public;
grant execute on function private.kept_in(uuid, uuid) to anon, authenticated;

-- Signed out, they aren't there: no title, no picture, no preview, no count, no comments.
alter policy "recipe overviews are public once they play, unless hidden" on public.recipes using (
  creator_id = (select auth.uid())
  or (video_ready_at is not null and taken_down_at is null
    and creator_id <> all (array(select private.hidden_ids()))
    and ((select auth.uid()) is not null or not private.kept_in(id, creator_id))));

create or replace function private.can_watch(recipe uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.recipes r
    where r.id = recipe
      and (
        r.creator_id = (select auth.uid())
        or (
          r.video_ready_at is not null
          and r.taken_down_at is null
          and r.creator_id not in (select private.hidden_ids())
          and ((select auth.uid()) is not null or not private.kept_in(r.id, r.creator_id))
          and (
            r.access = 'free'
            or exists (
              select 1 from public.subscriptions s
              where s.creator_id = r.creator_id and s.fan_id = (select auth.uid()) and s.status is distinct from 'unpaid'
            )
            or private.linked_to(r.creator_id)
          )
        )
      )
  )
$$;

-- Whose page is open: everybody's, but for a sample creator and who is leaving. Suspended has none either (link_page).
create or replace function private.page_open(person public.profiles) returns boolean
language sql immutable set search_path = '' as $$ select not person.demo and person.leaving_at is null $$;

-- What a page shows. `every`: also what's kept in, for a look at your own.
create function private.page_of(person public.profiles, every boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', person.name, 'bio', person.bio, 'photo', person.photo_url, 'recipes', coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'paid', r.access = 'paid', 'credit', r.credit) order by r.posted_at desc)
    from (select * from public.recipes r where r.creator_id = person.id and r.video_ready_at is not null
      and r.taken_down_at is null and (every or not private.kept_in(r.id, r.creator_id))
      order by r.posted_at desc limit 60) r), '[]'));
$$;
revoke execute on function private.page_of(public.profiles, boolean) from public;

create or replace function public.link_page(wanted text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when p.link <> l.link then jsonb_build_object('moved', p.link) else private.page_of(p, false) end
  from private.links l join public.profiles p on p.id = l.person_id
  where l.link = lower(wanted) and p.suspended_at is null and private.page_open(p)
$$;

-- A look at your own page with everything on it, for one hour. Only what the address is made from is kept, not the address.
create table private.previews (
  hash bytea primary key,
  person_id uuid not null references public.profiles on delete cascade,
  until_at timestamptz not null default now() + interval '1 hour'
);
create index previews_person on private.previews (person_id);
alter table private.previews enable row level security;

-- Your page's address: the plain one, or for an owner one that shows the recipes nobody else sees. Null: no recipe yet.
create function public.my_page() returns text
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles;
  token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  select * into me from public.profiles where id = (select auth.uid());
  if me.link is null or me.suspended_at is not null or not private.page_open(me) then return null; end if;
  if not exists (select 1 from private.owners o where o.id = me.id) then return 'https://cookwithsalt.com/' || me.link; end if;
  delete from private.previews where until_at < now();
  insert into private.previews (hash, person_id) values (sha256(token::bytea), me.id);
  return 'https://cookwithsalt.com/_/preview/' || token;
end $$;
revoke execute on function public.my_page() from public, anon;
grant execute on function public.my_page() to authenticated;

create function public.preview_page(token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.page_of(p, true) || jsonb_build_object('link', p.link)
  from private.previews v join public.profiles p on p.id = v.person_id
  where v.hash = sha256(token::bytea) and v.until_at > now() and p.suspended_at is null and private.page_open(p);
$$;
revoke execute on function public.preview_page(text) from public, anon, authenticated;
grant execute on function public.preview_page(text) to service_role;

-- Pages are open now, and which recipes are his own is known.
create or replace function private.not_ready() returns table (what text)
  language sql stable security definer set search_path = '' as $$
  select 'This copy doesn''t know where it is (private.this_is)' where not exists (select 1 from private.here)
  union all
  select 'Payments are ' || state || ' (private.payments)' from private.payments where state <> 'open'
  union all
  select 'Stripe was never set up here (private.set_up)' where not exists (select 1 from private.setups where done_at is not null)
  union all
  select 'Stripe: ' || m from (select answer from private.setups where done_at is not null order by id desc limit 1) s,
    jsonb_array_elements_text(s.answer -> 'missing') m
  union all
  select 'Alert: ' || words from private.alerts where last_at > now() - interval '2 days'
  union all
  select 'A refund isn''t done: ' || payment from private.refunds where done_at is null
  union all
  select 'A creator''s part of a refund isn''t back: ' || charge from private.money_back where not settled
  union all
  select count(*) || ' sample subscriptions are still there' from public.subscriptions where sample having count(*) > 0
  union all
  select count(*) || ' sample people are still there: delete from public.profiles where demo'
    from public.profiles where demo having count(*) > 0
  union all
  select count(*) || ' recipes of the owner''s aren''t named as his own video: they have to go (or private.on_web)'
    from public.recipes r where private.kept_in(r.id, r.creator_id) having count(*) > 0
  union all
  select 'There is no free recipe to watch' where not exists (
    select 1 from public.recipes r join public.profiles p on p.id = r.creator_id
    where r.access = 'free' and r.video_ready_at is not null and r.taken_down_at is null and not p.demo)
  union all
  select 'There is no paid recipe to unlock' where not exists (
    select 1 from public.recipes r join public.profiles p on p.id = r.creator_id
    where r.access = 'paid' and r.video_ready_at is not null and r.taken_down_at is null and not p.demo)
  union all
  select 'Reports wait for an answer' where private.gathered_reports(false) <> '[]';
$$;
