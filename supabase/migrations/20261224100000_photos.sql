-- Photos of what people made. Every time someone cooks a recipe is a row of its own, and its photo is
-- a file in the `made` bucket: <their id>/<the row's id>.jpg.
alter table public.cooks
  drop constraint cooks_pkey,
  add column id uuid primary key default gen_random_uuid(),
  add column taken_down_at timestamptz;
create index cooks_recipe on public.cooks (recipe_id, cooked_at desc, id desc);
create index cooks_person on public.cooks (user_id, cooked_at desc);
-- Until now only that there was a photo was kept, not the photo.
update public.cooks set photo = false where photo;

-- "12 cooked it" counts people, each once.
create function private.count_cooks() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r uuid := coalesce(new.recipe_id, old.recipe_id);
begin
  update public.recipes set cooks_count =
    (select count(distinct c.user_id) from public.cooks c where c.recipe_id = r)
  where id = r;
  return null;
end $$;
drop trigger cooks_count on public.cooks;
create trigger cooks_count after insert or delete on public.cooks
  for each row execute function private.count_cooks();

-- The same as for comments: not hidden, not taken down, on a recipe you see.
drop policy "who cooked it is public, unless hidden" on public.cooks;
create policy "who cooked it is public, unless hidden" on public.cooks for select
  using (
    (user_id = (select auth.uid())
      or (taken_down_at is null and user_id <> all (array(select private.hidden_ids()))))
    and exists (select 1 from public.recipes r where r.id = recipe_id)
  );

insert into private.limits values ('cook', 50), ('photo', 20);
-- Whether they've had fewer than a day's worth of these. (Not `use_up`: a rule may be read twice.)
create function private.may_add(what text) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select l.times from private.limits l where l.what = may_add.what) > case may_add.what
    when 'cook' then (select count(*) from public.cooks c
      where c.user_id = (select auth.uid()) and c.cooked_at > now() - interval '1 day')
    else (select count(*) from storage.objects o
      where o.bucket_id = 'made' and (storage.foldername(o.name))[1] = (select auth.uid())::text
        and o.created_at > now() - interval '1 day') end
$$;
revoke execute on function private.may_add(text) from public;
grant execute on function private.may_add(text) to authenticated;
create policy "not more than a day's worth" on public.cooks as restrictive for insert to authenticated
  with check (private.may_add('cook'));
-- Whether there's a photo is for `show_photo` to say, and when it was for the clock.
revoke insert on public.cooks from authenticated;
grant insert (recipe_id, user_id) on public.cooks to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('made', 'made', true, 5242880, array['image/jpeg']);
create policy "made: a photo of something you cooked" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'made'
    and not private.suspended()
    and private.may_add('photo')
    and exists (select 1 from public.cooks c
      where c.user_id = (select auth.uid()) and objects.name = c.user_id || '/' || c.id || '.jpg'));

-- Its photo is up: everyone sees it from now on.
create function public.show_photo(cook uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.cooks c set photo = true
    where c.id = cook and c.user_id = auth.uid() and not private.suspended()
      and exists (select 1 from storage.objects o
        where o.bucket_id = 'made' and o.name = c.user_id || '/' || c.id || '.jpg');
  if not found then raise exception 'There’s no photo'; end if;
end $$;
-- Takes a photo away: your own, or one on your recipe. That it was cooked stays.
create function public.remove_photo(cook uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.cooks c set photo = false
    where c.id = cook and (c.user_id = auth.uid()
      or exists (select 1 from public.recipes r where r.id = c.recipe_id and r.creator_id = auth.uid()));
  if not found then raise exception 'Not your photo' using errcode = '42501'; end if;
end $$;
revoke execute on function public.show_photo(uuid), public.remove_photo(uuid) from public, anon;
grant execute on function public.show_photo(uuid), public.remove_photo(uuid) to authenticated;

-- Files nothing shows any more: the photo, its recipe or its account is gone. An hour's grace for one
-- that's just gone up and isn't shown yet. The `sweep` function deletes them.
create function public.lost_photos() returns setof text
language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
  left join public.cooks c on o.name = c.user_id || '/' || c.id || '.jpg'
  where o.bucket_id = 'made' and (c.id is null or (not c.photo and o.created_at < now() - interval '1 hour'))
  limit 500
$$;
revoke execute on function public.lost_photos() from public, anon, authenticated;
grant execute on function public.lost_photos() to service_role;
select cron.schedule(
  'photos-sweep',
  '*/10 * * * *',
  $$select net.http_post(url := 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/sweep', body := '{}'::jsonb)
    where exists (select 1 from public.lost_photos())$$
);

-- Reporting a photo.
alter table public.reports
  drop constraint reports_check,
  drop constraint reports_reporter_id_recipe_id_comment_id_person_id_key,
  add column cook_id uuid references public.cooks (id) on delete cascade,
  add constraint reports_check check (num_nonnulls(recipe_id, comment_id, person_id, cook_id) = 1),
  add constraint reports_once unique nulls not distinct (reporter_id, recipe_id, comment_id, person_id, cook_id);
create index reports_cook on public.reports (cook_id);

create or replace function public.send_report(kind text, target uuid, reason text, note text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  there boolean;
begin
  if me is null then raise exception 'Sign in first'; end if;
  if (select count(*) from public.reports r
      where r.reporter_id = me and r.created_at > now() - interval '1 day') >= 50 then
    raise exception 'That’s a lot of reports for one day. Try again tomorrow.';
  end if;
  there := case kind
    when 'recipe' then exists (select 1 from public.recipes where id = target)
    when 'comment' then exists (select 1 from public.comments where id = target)
    when 'photo' then exists (select 1 from public.cooks where id = target and photo)
    when 'person' then target <> me and exists (select 1 from public.profiles where id = target)
    else false end;
  if not there then
    raise exception 'There’s nothing there to report';
  end if;
  insert into public.reports as r (reporter_id, recipe_id, comment_id, person_id, cook_id, reason, note)
  values (
    me,
    case when kind = 'recipe' then target end,
    case when kind = 'comment' then target end,
    case when kind = 'person' then target end,
    case when kind = 'photo' then target end,
    send_report.reason, trim(send_report.note))
  on conflict (reporter_id, recipe_id, comment_id, person_id, cook_id) do update
    set reason = excluded.reason, note = excluded.note, created_at = now(), settled_at = null;
end $$;

create or replace function private.gathered_reports(down boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(t) order by coalesce(t."settledAt", t.at) desc), '[]') from (
    select
      case when r.recipe_id is not null then 'recipe' when r.comment_id is not null then 'comment'
        when r.cook_id is not null then 'photo' else 'person' end as kind,
      coalesce(r.recipe_id, r.comment_id, r.person_id, r.cook_id) as id,
      coalesce(max(re.title), max(c.text), max(on_.title), max(p.name)) as title,
      jsonb_build_object('id', max(p.id::text), 'name', max(p.name)) as by,
      coalesce(r.recipe_id::text, max(c.recipe_id::text), max(k.recipe_id::text)) as "recipeId",
      max(r.created_at) as at,
      case when down then max(coalesce(re.taken_down_at, c.taken_down_at, k.taken_down_at, p.suspended_at)) end as "settledAt",
      jsonb_agg(jsonb_build_object('reason', r.reason, 'by', who.name, 'note', r.note, 'at', r.created_at)
        order by r.created_at desc) as reports
    from public.reports r
    join public.profiles who on who.id = r.reporter_id
    left join public.recipes re on re.id = r.recipe_id
    left join public.comments c on c.id = r.comment_id
    left join public.cooks k on k.id = r.cook_id
    left join public.recipes on_ on on_.id = k.recipe_id
    join public.profiles p on p.id = coalesce(r.person_id, re.creator_id, c.user_id, k.user_id)
    -- A photo its maker took away is dealt with.
    where (k.id is null or k.photo) and case when down
      then r.settled_at is not null and case
        when r.recipe_id is not null then re.taken_down_at is not null
        when r.comment_id is not null then c.taken_down_at is not null
        when r.cook_id is not null then k.taken_down_at is not null
        else p.suspended_at is not null end
      else r.settled_at is null end
    group by r.recipe_id, r.comment_id, r.person_id, r.cook_id
  ) t
$$;

create or replace function public.settle_report(kind text, target uuid, action text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  last_ timestamptz;
  why text;
begin
  if not private.is_owner() then raise exception 'Only salt can do that' using errcode = '42501'; end if;
  if kind not in ('recipe', 'comment', 'person', 'photo') or action not in ('keep', 'takeDown', 'undo', 'restore') then
    raise exception 'Unknown action';
  end if;
  if kind = 'person' and action = 'takeDown' and exists (select 1 from private.owners o where o.id = target) then
    raise exception 'That’s you';
  end if;
  if action = 'undo' then
    select max(r.settled_at) into last_ from public.reports r
      where coalesce(r.recipe_id, r.comment_id, r.person_id, r.cook_id) = target;
    update public.reports r set settled_at = null
      where coalesce(r.recipe_id, r.comment_id, r.person_id, r.cook_id) = target and r.settled_at = last_;
  elsif action <> 'restore' then
    -- The reason most people gave.
    select mode() within group (order by r.reason) into why from public.reports r
      where coalesce(r.recipe_id, r.comment_id, r.person_id, r.cook_id) = target and r.settled_at is null;
    update public.reports r set settled_at = now()
      where coalesce(r.recipe_id, r.comment_id, r.person_id, r.cook_id) = target and r.settled_at is null;
  end if;
  if action = 'keep' then return; end if;
  if kind = 'recipe' then
    update public.recipes set
      taken_down_at = case when action = 'takeDown' then now() end,
      taken_down_reason = case when action = 'takeDown' then coalesce(why, '') end
      where id = target;
  elsif kind = 'comment' then
    update public.comments set taken_down_at = case when action = 'takeDown' then now() end where id = target;
  elsif kind = 'photo' then
    update public.cooks set taken_down_at = case when action = 'takeDown' then now() end where id = target;
  else
    update public.profiles set suspended_at = case when action = 'takeDown' then now() end where id = target;
  end if;
end $$;
