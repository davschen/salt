-- The safety migration picked salt's owner by name and found an unused test account of the same
-- name. The owner is the one who has signed in.
delete from private.owners;
insert into private.owners
  select p.id from public.profiles p join auth.users u on u.id = p.id
  where p.name = 'David Chen' and not p.demo
    and u.email_confirmed_at is not null and u.last_sign_in_at is not null
  order by p.created_at limit 1;
