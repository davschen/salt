-- Substack bridge access, against the live database inside a transaction that rolls back.
-- Every row should read ok = true (checked 2026-12-21).
begin;
create temp table results (step text, ok boolean) on commit drop;
do $$
declare
  fan uuid; fan_email text; rec uuid; creator uuid; other uuid; seen int;
begin
  select u.id, lower(u.email) into fan, fan_email from auth.users u
    join public.profiles p on p.id = u.id where not p.demo and u.email_confirmed_at is not null
      and exists (select 1 from public.recipes r where r.access = 'paid' and r.creator_id <> u.id) limit 1;
  select r.id, r.creator_id into rec, creator from public.recipes r
    where r.access = 'paid' and r.creator_id <> fan
      and not exists (select 1 from public.subscriptions s where s.fan_id = fan and s.creator_id = r.creator_id)
    limit 1;
  select id into other from public.profiles where id not in (fan, creator) limit 1;

  perform set_config('request.jwt.claims', json_build_object('sub', fan, 'role', 'authenticated')::text, true);
  insert into results values ('no link: locked', not private.can_watch(rec));
  insert into public.linked_memberships (creator_id, email, expires_at) values (creator, fan_email, now() + interval '90 days');
  insert into results values ('linked: open', private.can_watch(rec));
  insert into results values ('my_linked_memberships lists it', exists (select 1 from public.my_linked_memberships() m where m.creator_id = creator));
  update public.linked_memberships set expires_at = now() - interval '1 minute' where creator_id = creator and email = fan_email;
  insert into results values ('expired: locked', not private.can_watch(rec));
  update public.linked_memberships set creator_id = other, expires_at = now() + interval '1 day' where creator_id = creator and email = fan_email;
  insert into results values ('linked to another creator: locked', not private.can_watch(rec));
  update public.linked_memberships set creator_id = creator where creator_id = other and email = fan_email;
  perform set_config('request.jwt.claims', json_build_object('sub', other, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into seen from public.linked_memberships where creator_id = creator;
  execute 'reset role';
  insert into results values ('other creator cannot read the list', seen = 0);
end $$;
select * from results;
rollback;
