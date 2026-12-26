-- A creator's link, cookwithsalt.com/maria: made with their first recipe, theirs to change. Every one
-- they've had keeps leading to them and never goes to anybody else, not even once they've left.
alter table public.profiles add column link text unique;

create table private.links (
  link text primary key
    check (char_length(link) between 2 and 30 and link ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  -- Nobody: they left, and it stays taken.
  person_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index links_person on private.links (person_id);
alter table private.links enable row level security;
revoke all on private.links from public, anon, authenticated;

-- Words the site needs, now or later, and those that would pass for salt itself.
create function private.link_kept(link text) returns boolean
language sql immutable set search_path = '' as $$
  select link = any (string_to_array(
    'about account accounts admin all api app apple apps android assets auth billing blog browse calendar careers cdn '
    'checkout contact content cook cooks cookwithsalt copyright creator creators css dashboard discover dmca docs '
    'download email explore faq favicon feed fonts free get gift gifts google hello help home images img index invite ios '
    'iphone jobs js legal link links login logout mail me media mod moderator news newsletter notifications null '
    'official open owner page pages partners pay payment payments payouts play post posts press pricing privacy '
    'profile recipe recipes refund refunds report reports robots root rss safety salt saltapp search security sent '
    'settings share shop sign-in sign-out sign-up signin signout signup sitemap start static status store stripe '
    'subscribe subscriber subscribers subscription subscriptions support system tag tags team terms test tos '
    'trust undefined unsubscribe update updates upload user users video videos web webhook webhooks well-known www',
    ' ')) or link ~ '^salt-(admin|app|help|hq|official|payments|safety|staff|support|team)$'
$$;

-- "María's Kitchen" is marias-kitchen. '' when nothing's left, as with 王.
create function private.link_from(name text) returns text
language sql immutable set search_path = '' as $$
  select trim(both '-' from left(trim(both '-' from regexp_replace(
    regexp_replace(
      translate(replace(replace(replace(replace(lower(normalize(name, nfkd)), 'ß', 'ss'), 'æ', 'ae'), 'œ', 'oe'), 'þ', 'th'),
        'øłđðı', 'olddi'),
      '[''’‘`´]|[\u0300-\u036f]', '', 'g'),
    '[^a-z0-9]+', '-', 'g')), 26))
$$;

-- Gives somebody a link if they have none: their name, with a number if it's taken.
create function private.give_link(person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  base text; next text; n int := 1;
begin
  select case when named then private.link_from(name) else '' end into base
    from public.profiles where id = person and link is null;
  if not found then return; end if;
  if char_length(base) < 2 then base := 'cook'; end if;
  loop
    next := base || case when n > 1 then '-' || n else '' end;
    if not private.link_kept(next) then
      insert into private.links (link, person_id) values (next, person) on conflict do nothing;
      exit when found;
    end if;
    n := n + 1;
    if n > 500 then return; end if;
  end loop;
  update public.profiles set link = next where id = person;
end $$;

create function private.link_with_recipe() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.give_link(new.creator_id);
  return new;
end $$;
create trigger link_with_recipe after insert on public.recipes
  for each row execute function private.link_with_recipe();

-- Changes yours. { link } when it's done, or { error }: 'letters' (2 to 30 of a to z, digits and single
-- hyphens), 'taken', 'kept' (salt needs it), 'often' (ten so far) or 'none' (no recipe posted yet).
create function public.change_link(wanted text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  want text := lower(trim(wanted));
  mine public.profiles;
begin
  select * into mine from public.profiles where id = me for update;
  if not found or mine.suspended_at is not null or mine.link is null then
    return jsonb_build_object('error', 'none');
  end if;
  if want = mine.link then return jsonb_build_object('link', want); end if;
  if want is null or char_length(want) not between 2 and 30 or want !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    return jsonb_build_object('error', 'letters');
  end if;
  if private.link_kept(want) then return jsonb_build_object('error', 'kept'); end if;
  -- One they had before is still theirs.
  if not exists (select 1 from private.links l where l.link = want and l.person_id = me) then
    -- Each stays taken for good, so nobody gets to collect them.
    if (select count(*) from private.links l where l.person_id = me) >= 10 then
      return jsonb_build_object('error', 'often');
    end if;
    insert into private.links (link, person_id) values (want, me) on conflict do nothing;
    if not found then return jsonb_build_object('error', 'taken'); end if;
  end if;
  update public.profiles set link = want where id = me;
  return jsonb_build_object('link', want);
end $$;

-- Whose pages the web shows. Only the sample creator's until the owner says so (2026-12-26): his own
-- recipes are tests with other people's videos.
create function private.page_open(person public.profiles) returns boolean
language sql immutable set search_path = '' as $$ select person.demo $$;

-- What a link leads to, for the web page: { moved } for one they had before, their page, or null. Which
-- recipes show, and how much of each video, is decided by the `video` function as for anyone signed out.
create function public.link_page(wanted text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case
    when p.link <> l.link then jsonb_build_object('moved', p.link)
    else jsonb_build_object('name', p.name, 'bio', p.bio, 'photo', p.photo_url, 'recipes', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'paid', r.access = 'paid') order by r.posted_at desc)
      from (select * from public.recipes r where r.creator_id = p.id and r.video_ready_at is not null
        and r.taken_down_at is null order by r.posted_at desc limit 60) r), '[]'))
  end
  from private.links l join public.profiles p on p.id = l.person_id
  where l.link = lower(wanted) and p.suspended_at is null and private.page_open(p)
$$;

revoke execute on function private.link_kept(text), private.link_from(text), private.give_link(uuid),
  private.link_with_recipe(), private.page_open(public.profiles) from public, anon, authenticated;
revoke execute on function public.change_link(text), public.link_page(text) from public, anon, authenticated;
grant execute on function public.change_link(text) to authenticated;
grant execute on function public.link_page(text) to service_role;

-- Everyone who has posted already. Maria's kitchen is `maria`.
do $$
declare p record; maria uuid;
begin
  select id into maria from public.profiles where demo and name = 'Maria''s kitchen';
  if maria is not null then
    insert into private.links (link, person_id) values ('maria', maria);
    update public.profiles set link = 'maria' where id = maria;
  end if;
  for p in select id from public.profiles x where link is null
    and exists (select 1 from public.recipes r where r.creator_id = x.id) order by created_at, id
  loop perform private.give_link(p.id); end loop;
end $$;
