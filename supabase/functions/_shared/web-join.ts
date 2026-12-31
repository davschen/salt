// Somebody paid on a creator's web page, without an account. Stripe asked for their email: this finds the person or makes
// them, and lets the subscription stand or ends it and gives the money back. Safe at any time, twice, and at the same time
// as another: the database decides once for each subscription (migration `web_join`).
import type Stripe from 'npm:stripe@23.4.0';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.121.0';

import { copyOf } from './copy.ts';
import { type Joined, joinedEmail, type Said } from './join-words.ts';
import { FROM } from './notify.ts';
import { end, giveBack, LIVE, syncPair } from './subscriptions.ts';

/** The person with this address, made now if there's none. The code at their first sign-in proves it's theirs. */
async function personAt(db: SupabaseClient, email: string): Promise<string> {
  const find = async () => {
    const { data, error } = await db.rpc('person_by_email', { address: email });
    if (error) throw error;
    return data as string | null;
  };
  const known = await find();
  if (known) return known;
  const { data, error } = await db.auth.admin.createUser({ email, email_confirm: true });
  if (data?.user) return data.user.id;
  // Another message about the same payment made them in this moment.
  const now = await find();
  if (now) return now;
  throw error ?? new Error('No account could be made');
}

/** Null: not a subscription from the web, or not one that was ever paid. */
export async function arrive(
  s: Stripe,
  db: SupabaseClient,
  sub: Stripe.Subscription,
): Promise<Joined | null> {
  const { web, creator_id: creator } = sub.metadata;
  if (!web || !creator) return null;
  const { data: before, error } = await db.rpc('web_sub', { sub: sub.id });
  if (error) throw error;
  if (!before && !LIVE.has(sub.status)) return null;

  const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  const customer = await s.customers.retrieve(customerId);
  const email = customer.deleted ? '' : (customer.email ?? '').trim().toLowerCase();
  if (!email && !before) throw new Error(`${sub.id} was paid on the web without an address`);
  const { data: who } = await db
    .from('profiles')
    .select('name,link')
    .eq('id', creator)
    .maybeSingle();
  const said = (verdict: Said): Joined => ({
    ...{ verdict, email, creator: who?.name ?? '', link: who?.link ?? '' },
    ...{ cents: sub.items.data[0]?.price.unit_amount ?? 0, free: Boolean(sub.trial_end) },
  });
  if (before?.settled) return said(before.verdict);

  const person: string = before?.person ?? (await personAt(db, email));
  const { data: claim, error: unclaimed } = await db.rpc('web_claim', {
    ...{ sub: sub.id, customer: customerId, person, creator },
    free_days: Boolean(sub.trial_end),
  });
  if (unclaimed) throw unclaimed;
  let verdict: Said = claim.verdict;
  if (verdict === 'in' || verdict === 'already') {
    // From here it's one like any other. Whether it stands beside what they pay already is known at Stripe.
    await s.subscriptions.update(sub.id, { metadata: { fan_id: person } });
    const kept = await syncPair(s, db, { fan: person, creator, customer: customerId });
    verdict = !kept ? 'gone' : kept.id === sub.id ? 'in' : 'already';
  } else {
    // The money first, so that a failure in between is tried again.
    await giveBack(s, sub.id, `paid on the web: ${verdict}`);
    await end(s, sub.id);
  }
  const { data: first, error: open } = await db.rpc('web_settle', { sub: sub.id, said: verdict });
  if (open) throw open;
  if (first) await write(said(verdict));
  return said(verdict);
}

/** One email, once. The page they see says the same, so one that fails is only noted. On the test copy only to Resend's own test addresses. */
async function write(a: Joined) {
  const key = Deno.env.get('RESEND_API_KEY');
  const real = copyOf(Deno.env.get('SALT_COPY')) === 'real';
  if (!key || !(real || a.email.endsWith('@resend.dev'))) return;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [a.email], ...joinedEmail(a) }),
  }).catch(() => null);
  if (!res?.ok) console.error('web-join: no email', a.verdict, res?.status);
}

/** Our table says what Stripe says about this one, whoever it's from. */
export async function syncSubscription(s: Stripe, db: SupabaseClient, id: string) {
  const sub = await s.subscriptions.retrieve(id);
  const { fan_id: fan, creator_id: creator, web } = sub.metadata;
  if (web && !fan) return arrive(s, db, sub);
  // Not made by us.
  if (!fan || !creator) return null;
  const customer = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  return syncPair(s, db, { fan, creator, customer });
}
