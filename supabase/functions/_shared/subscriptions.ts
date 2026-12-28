// Who subscribes to whom, as Stripe has it. One fan and one creator have one subscription: this looks at all of
// them at Stripe, keeps one, gives the others back, and writes what's left into our table.
import type Stripe from 'npm:stripe@23.4.0';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.121.0';

import { alert } from './alert.ts';
import { applicationFee } from './pricing.ts';
import { refund } from './refund.ts';

/** Declined counts too: Stripe tries the card again for two weeks. */
export const LIVE = new Set(['active', 'trialing', 'past_due']);

/**
 * Whether it ends at the end of the month. Cancelled on Stripe's own page it has a date (`cancel_at`), cancelled by us the other:
 * docs.stripe.com/billing/subscriptions/billing-mode/compare.
 */
export const isEnding = (sub: Pick<Stripe.Subscription, 'cancel_at_period_end' | 'cancel_at'>) =>
  sub.cancel_at_period_end || Boolean(sub.cancel_at);
/** What makes an ending one go on. */
export const goesOn = (sub: Stripe.Subscription): Stripe.SubscriptionUpdateParams =>
  sub.cancel_at && !sub.cancel_at_period_end ? { cancel_at: '' } : { cancel_at_period_end: false };

/** What a subscription is made with: whose it is, the free days, and what goes to the creator. */
export const termsOf = (t: {
  meta: Record<string, string>;
  trial: number;
  /** Salt's own part, in percent. */
  fee: number;
  cents: number;
  account: string | null;
}) => ({
  metadata: t.meta,
  ...(t.trial && { trial_period_days: t.trial }),
  ...(t.account && {
    application_fee_percent: applicationFee(t.fee, t.cents),
    transfer_data: { destination: t.account },
  }),
});

/** `customer`: one to look at besides the fan's own, when a message is about it (theirs are gone once they are). */
export type Pair = { fan: string; creator: string; customer?: string };

/** Everybody this person is at Stripe: one from the app, and one for each time they paid on the web. */
export async function customersOf(db: SupabaseClient, person: string): Promise<string[]> {
  const { data, error } = await db.from('customers').select('id').eq('profile_id', person);
  // Not "none": they'd be let go of, or pay twice.
  if (error) throw error;
  return data.map((c) => c.id as string);
}

/** What this person pays this creator now: what works before what's declined, then the oldest. */
async function live(s: Stripe, db: SupabaseClient, { fan, creator, customer }: Pair) {
  const found: Stripe.Subscription[] = [];
  for (const one of new Set([...(await customersOf(db, fan)), ...(customer ? [customer] : [])]))
    for await (const sub of s.subscriptions.list({ customer: one, limit: 100 }))
      if (
        LIVE.has(sub.status) &&
        sub.metadata.fan_id === fan &&
        sub.metadata.creator_id === creator
      )
        found.push(sub);
  const late = (sub: Stripe.Subscription) => Number(sub.status === 'past_due');
  return found.sort(
    (a, b) => late(a) - late(b) || a.created - b.created || a.id.localeCompare(b.id),
  );
}

/** Already ended is fine; anything else has to stop us, so nobody keeps being charged. */
export async function end(s: Stripe, id: string) {
  try {
    await s.subscriptions.cancel(id);
  } catch (e) {
    if ((e as { code?: string }).code !== 'resource_missing') throw e;
  }
}

/** Declined at the end of a free trial: nothing was ever paid, so there's nothing to keep them in for. */
async function neverPaid(s: Stripe, sub: Stripe.Subscription) {
  if (sub.status !== 'past_due' || !sub.trial_end) return false;
  // The free days have a paid invoice too, of nothing.
  for await (const i of s.invoices.list({ subscription: sub.id, status: 'paid', limit: 100 }))
    if (i.amount_paid > 0) return false;
  return true;
}

/** Every payment of a subscription, back whole. */
export async function giveBack(s: Stripe, subscription: string, why: string) {
  for await (const invoice of s.invoices.list({
    ...{ subscription, status: 'paid', limit: 100 },
    expand: ['data.payments'],
  }))
    for (const { status, payment } of invoice.payments?.data ?? []) {
      const id = payment.payment_intent;
      if (status === 'paid' && id) await refund(s, typeof id === 'string' ? id : id.id, { why });
    }
}

/**
 * Makes our table say what Stripe says about these two, now. Safe at any time, twice, and at the same time as
 * another. Answers with the subscription they have, or null. Its status is `unpaid` for who never paid: that locks
 * the paid recipes, and Stripe goes on trying.
 */
export async function syncPair(s: Stripe, db: SupabaseClient, pair: Pair) {
  const { fan, creator } = pair;
  const { data: ticket, error } = await db.rpc('sync_ticket', { fan, creator });
  if (error) throw error;
  const { count: blocked, error: unknown } = await db
    .from('blocks')
    .select('blocker_id', { count: 'exact', head: true })
    .in('blocker_id', [fan, creator])
    .in('blocked_id', [fan, creator]);
  if (unknown) throw unknown;

  const { data: barred, error: unsure } = await db.rpc('is_barred', { fan, creator });
  if (unsure) throw unsure;

  const [first, ...others] = await live(s, db, pair);
  let keep: Stripe.Subscription | undefined = first;
  // One of them is gone, or they blocked each other while the checkout was still open: nobody pays for that.
  // Nor after a dispute.
  if (ticket === null || blocked || barred) {
    for (const sub of [keep, ...others]) {
      if (!sub) continue;
      // They got nothing for it.
      if (!barred && Date.now() / 1000 - sub.created < 2 * 86_400)
        await giveBack(s, sub.id, 'paid after it was over');
      await end(s, sub.id);
    }
    if (keep && ticket === null)
      await alert(
        `orphan-${keep.id}`,
        `${keep.id} was paid by or for somebody who left. It's ended.`,
      );
    if (ticket !== null) await write(db, pair, ticket, null);
    return null;
  }

  for (const extra of others) {
    // Paid twice: the money first, so that a failure in between is tried again.
    if (extra.created >= keep.created) {
      await giveBack(s, extra.id, 'paid twice');
      await alert(
        `twice-${extra.id}`,
        `Somebody subscribed twice to the same creator. ${extra.id} is ended and paid back, ${keep.id} goes on.`,
      );
      // They cancelled one and then paid again: they want to stay.
      if (isEnding(keep) && !isEnding(extra))
        keep = await s.subscriptions.update(keep.id, goesOn(keep));
    }
    await end(s, extra.id);
  }
  const now = keep && {
    ...keep,
    status: (await neverPaid(s, keep)) ? ('unpaid' as const) : keep.status,
  };
  await write(db, pair, ticket, now ?? null);
  return now ?? null;
}

async function write(
  db: SupabaseClient,
  { fan, creator }: Pair,
  ticket: number,
  sub: Stripe.Subscription | null,
) {
  const item = sub?.items.data[0];
  const { error } = await db.rpc('sync_write', {
    ...{ fan, creator, ticket },
    sub: sub && {
      ...{
        id: sub.id,
        status: sub.status,
        started: sub.start_date,
        cents: item?.price.unit_amount,
      },
      ...{ ends: item?.current_period_end, ending: isEnding(sub) },
      recipe: sub.metadata.recipe_id ?? null,
    },
  });
  if (error) throw error;
}
