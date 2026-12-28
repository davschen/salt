-- Subscribing on a creator's web page, without an account first. Stripe asks for the email; who that is, and whether this
-- subscription stands, is decided here, once for each.

create table private.web_subs (
  id text primary key,
  person_id uuid references public.profiles on delete cascade,
  creator_id uuid not null,
  -- in: it stands. already: they subscribe already. trial: they had the free days before. self: their own page.
  -- gone: the creator left or is suspended, or one of the two doesn't want the other.
  verdict text not null check (verdict in ('in', 'already', 'trial', 'self', 'gone')),
  made_at timestamptz not null default now(),
  -- Everything it takes is done, at Stripe too.
  settled_at timestamptz
);
create index web_subs_person on private.web_subs (person_id);
alter table private.web_subs enable row level security;

-- Somebody by the address they paid with. Capitals and spaces don't make another person.
create function public.person_by_email(address text) returns uuid
language sql stable security definer set search_path = '' as $$
  select u.id from auth.users u join public.profiles p on p.id = u.id
  where lower(u.email) = lower(trim(address)) order by p.created_at limit 1;
$$;

-- What becomes of a subscription paid on the web. The first who asks decides it; everybody after gets the same answer.
create function public.web_claim(sub text, customer text, person uuid, creator uuid, free_days boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  said text;
begin
  perform pg_advisory_xact_lock(hashtextextended(person::text || creator::text, 0));
  if not exists (select 1 from private.web_subs w where w.id = sub) then
    said := case
      when person = creator then 'self'
      when not exists (select 1 from public.profiles p where p.id = creator and p.leaving_at is null and p.suspended_at is null)
        or exists (select 1 from public.blocks b where (b.blocker_id, b.blocked_id) in ((person, creator), (creator, person)))
        or public.is_barred(person, creator) then 'gone'
      when exists (select 1 from public.subscriptions s where s.fan_id = person and s.creator_id = creator and not s.sample) then 'already'
      when free_days and exists (select 1 from public.past_subscriptions s where s.fan_id = person and s.creator_id = creator) then 'trial'
      else 'in' end;
    insert into private.web_subs (id, person_id, creator_id, verdict) values (sub, person, creator, said);
    insert into public.customers (id, profile_id) values (customer, person) on conflict do nothing;
    -- The app pays with it too, for somebody who had none.
    insert into public.billing (profile_id, stripe_customer_id) values (person, customer)
      on conflict (profile_id) do update set stripe_customer_id = excluded.stripe_customer_id
      where billing.stripe_customer_id is null;
  end if;
  return public.web_sub(sub);
end $$;

create function public.web_sub(sub text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('verdict', w.verdict, 'person', w.person_id, 'creator', w.creator_id, 'settled', w.settled_at is not null)
  from private.web_subs w where w.id = sub;
$$;

-- Done. True for whoever was first: that one writes the email.
create function public.web_settle(sub text, said text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update private.web_subs set verdict = said, settled_at = now() where id = sub and settled_at is null;
  return found;
end $$;

-- How often something without an account may be asked for. `who` is an address, a creator or an email, as a hash.
create table private.web_tries (
  who bytea not null,
  what text not null,
  hour timestamptz not null default date_trunc('hour', now()),
  times int not null default 1,
  primary key (who, what, hour)
);
alter table private.web_tries enable row level security;
create function public.web_try(who text, what text, most int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  insert into private.web_tries as t (who, what) values (sha256(convert_to(web_try.who, 'utf8')), web_try.what)
    on conflict on constraint web_tries_pkey do update set times = t.times + 1 returning times into n;
  if n = 1 then delete from private.web_tries t where t.hour < now() - interval '2 days'; end if;
  return n <= most;
end $$;

-- What a page needs to sell: the price, the free days, and whether this creator can be paid.
create or replace function private.page_of(person public.profiles, every boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', person.id, 'link', person.link, 'name', person.name, 'bio', person.bio, 'photo', person.photo_url,
    'cents', person.price_cents, 'trial', person.trial_days, 'ready', person.payouts_ready, 'recipes', coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'paid', r.access = 'paid', 'credit', r.credit) order by r.posted_at desc)
    from (select * from public.recipes r where r.creator_id = person.id and r.video_ready_at is not null
      and r.taken_down_at is null and (every or not private.kept_in(r.id, r.creator_id))
      order by r.posted_at desc limit 60) r), '[]'));
$$;

do $$ declare f text; begin
  foreach f in array array['person_by_email(text)', 'web_claim(text, text, uuid, uuid, boolean)', 'web_sub(text)', 'web_settle(text, text)',
    'web_try(text, text, int)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
