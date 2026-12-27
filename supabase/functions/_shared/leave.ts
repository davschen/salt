// Leaving Salt. Nobody pays for what they can't get, and nobody loses what they paid for: a creator with paying
// subscribers goes when the last paid month ends.
import type Stripe from 'npm:stripe@23.4.0';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.121.0';
import Mux from 'npm:@mux/mux-node@15.5.1';

import { billing } from './stripe.ts';
import { end } from './subscriptions.ts';

const muxReady = Deno.env.get('MUX_TOKEN_ID') && Deno.env.get('MUX_TOKEN_SECRET');
const mux = muxReady
  ? new Mux({
      tokenId: Deno.env.get('MUX_TOKEN_ID'),
      tokenSecret: Deno.env.get('MUX_TOKEN_SECRET'),
    })
  : null;

const AT_ONCE = 10;
async function each<T>(list: T[], work: (one: T) => Promise<unknown>) {
  for (let i = 0; i < list.length; i += AT_ONCE)
    await Promise.all(list.slice(i, i + AT_ONCE).map(work));
}

type Paid = { stripe_subscription_id: string; current_period_end: string };
async function paid(db: SupabaseClient, who: { creator_id: string } | { fan_id: string }) {
  const rows: Paid[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from('subscriptions')
      .select('stripe_subscription_id,current_period_end')
      .match(who)
      .not('stripe_subscription_id', 'is', null)
      .order('stripe_subscription_id')
      .range(from, from + 999);
    if (error) throw error;
    rows.push(...(data as Paid[]));
    if (data.length < 1000) return rows;
  }
}

/** What leaving would mean today: how many people pay you, and the day the last of them has had their month. */
export async function leaving(db: SupabaseClient, me: string) {
  const fans = await paid(db, { creator_id: me });
  const last = Math.max(0, ...fans.map((f) => Date.parse(f.current_period_end) || 0));
  return { subscribers: fans.length, on: fans.length ? new Date(last).toISOString() : null };
}

const gone = (e: unknown) => (e as { code?: string }).code === 'resource_missing';

/** No new subscribers and no renewals from now on. Answers with the day, or null when nobody pays: go now. */
export async function startLeaving(s: Stripe, db: SupabaseClient, me: string) {
  const { subscribers, on } = await leaving(db, me);
  if (!subscribers) return null;
  // First the door, then who's inside.
  const { error } = await db.from('profiles').update({ leaving_at: on }).eq('id', me);
  if (error) throw error;
  await closeCheckouts(s, (open) => open.metadata?.creator_id === me);
  await stopRenewals(s, [
    ...(await paid(db, { creator_id: me })),
    // What they pay others: they may still take it all back.
    ...(await paid(db, { fan_id: me })),
  ]);
  return on;
}

/** Ends at the end of the month, and remembers that it was us and not the fan. */
const stopRenewals = (s: Stripe, subs: Paid[]) =>
  each(subs, async ({ stripe_subscription_id: id }) => {
    try {
      const sub = await s.subscriptions.retrieve(id);
      if (!sub.cancel_at_period_end)
        await s.subscriptions.update(id, {
          cancel_at_period_end: true,
          metadata: { leaving: 'yes' },
        });
    } catch (e) {
      if (!gone(e)) throw e;
    }
  });

/** They stay after all: everything goes on, but for what a fan cancelled themselves. */
export async function stay(s: Stripe, db: SupabaseClient, me: string) {
  const subs = [...(await paid(db, { creator_id: me })), ...(await paid(db, { fan_id: me }))];
  await each(subs, async ({ stripe_subscription_id: id }) => {
    try {
      const sub = await s.subscriptions.retrieve(id);
      if (sub.metadata.leaving)
        await s.subscriptions.update(id, {
          cancel_at_period_end: false,
          metadata: { leaving: '' },
        });
    } catch (e) {
      if (!gone(e)) throw e;
    }
  });
  const { error } = await db.from('profiles').update({ leaving_at: null }).eq('id', me);
  if (error) throw error;
}

async function closeCheckouts(
  s: Stripe,
  which: (open: Stripe.Checkout.Session) => boolean,
  customer?: string,
) {
  for await (const open of s.checkout.sessions.list({
    ...{ status: 'open', limit: 100 },
    ...(customer && { customer }),
  }))
    // Paid in this moment: the message about it ends it and gives the money back.
    if (which(open)) await s.checkout.sessions.expire(open.id).catch(() => undefined);
}

/**
 * Deletes a person for good. In order: every subscription they pay or are paid by, their videos, their profile (the
 * database takes everything of theirs with it), their sign-in. If Stripe doesn't answer, nothing is deleted.
 */
export async function deletePerson(s: Stripe, db: SupabaseClient, me: string) {
  const { stripe_customer_id: customer } = await billing(db, me);
  if (customer) await closeCheckouts(s, () => true, customer);
  const subs = [...(await paid(db, { creator_id: me })), ...(await paid(db, { fan_id: me }))];
  await each(subs, ({ stripe_subscription_id: id }) => end(s, id));
  // And what our table doesn't know of: everything their customer still pays at Stripe.
  if (customer) for await (const sub of s.subscriptions.list({ customer })) await end(s, sub.id);

  const { data: videos } = await db
    .from('recipes')
    .select('mux_asset_id')
    .eq('creator_id', me)
    .not('mux_asset_id', 'is', null);
  for (const { mux_asset_id: id } of videos ?? [])
    await mux?.video.assets.delete(id as string).catch(() => undefined);

  const { error } = await db.from('profiles').delete().eq('id', me);
  if (error) throw error;
  const { error: signIn } = await db.auth.admin.deleteUser(me);
  if (signIn) throw signIn;
}
