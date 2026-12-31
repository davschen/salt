// Somebody told their bank they didn't want this payment.
import type Stripe from 'npm:stripe@23.4.0';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.121.0';

import { alert } from './alert.ts';
import { squareUp } from './refund.ts';
import { syncPair } from './subscriptions.ts';

const idOf = (thing: string | { id: string }) => (typeof thing === 'string' ? thing : thing.id);

/** The subscription a payment was for. */
async function subscriptionOf(s: Stripe, dispute: Stripe.Dispute) {
  if (!dispute.payment_intent) return null;
  const { data } = await s.invoicePayments.list({
    payment: { type: 'payment_intent', payment_intent: idOf(dispute.payment_intent) },
    expand: ['data.invoice'],
  });
  const of = (data[0]?.invoice as Stripe.Invoice | undefined)?.parent?.subscription_details;
  return of ? s.subscriptions.retrieve(idOf(of.subscription)) : null;
}

export async function disputed(
  s: Stripe,
  db: SupabaseClient,
  type: string,
  dispute: Stripe.Dispute,
) {
  const charge = idOf(dispute.charge);
  await alert(
    `dispute-${dispute.id}`,
    `A fan disputes a payment of $${dispute.amount / 100} (${dispute.reason}, ${charge}). Now: ${dispute.status}.${dispute.status === 'needs_response' ? " Answer it in Stripe's dashboard within a week." : ''}`,
  );
  // Only asked about, nothing taken yet; or closed, which changes nothing any more.
  if (type !== 'charge.dispute.funds_withdrawn' && type !== 'charge.dispute.funds_reinstated')
    return;
  if (type === 'charge.dispute.funds_withdrawn') {
    // Their bank would take the next one back too: it ends at once, and there's no new one for these two.
    const sub = await subscriptionOf(s, dispute);
    const { fan_id: fan, creator_id: creator } = sub?.metadata ?? {};
    if (sub && fan && creator) {
      const { error } = await db.rpc('bar', { fan, creator, why: dispute.id });
      if (error) throw error;
      await syncPair(s, db, { fan, creator, customer: idOf(sub.customer) });
    }
  }
  await squareUp(s, db, charge);
}
