// Stripe tells us about payments here. Every event is verified, applied once, and the
// subscription is re-read from Stripe, so duplicate or out-of-order events can't leave stale access.
import Stripe from 'npm:stripe@23.4.0';

import { admin as db } from '../_shared/admin.ts';
import { alert } from '../_shared/alert.ts';
import { disputed } from '../_shared/disputes.ts';
import { cardChanged, creatorsAccount } from '../_shared/accounts.ts';
import { hookSecrets } from '../_shared/settings.ts';
import { squareUp } from '../_shared/refund.ts';
import { COPY, json, noStripe, stripe } from '../_shared/stripe.ts';
import { syncSubscription } from '../_shared/subscriptions.ts';

/** The one of ours it's signed with; null when none fits. */
async function read(s: Stripe, req: Request): Promise<Stripe.Event | null> {
  const [body, signature] = [await req.text(), req.headers.get('stripe-signature') ?? ''];
  for (const secret of await hookSecrets(db))
    try {
      return await s.webhooks.constructEventAsync(
        ...([body, signature, secret, undefined] as const),
        Stripe.createSubtleCryptoProvider(),
      );
    } catch {
      // Not that one.
    }
  return null;
}

function subscriptionOf(event: Stripe.Event): string | null {
  // deno-lint-ignore no-explicit-any
  const o = event.data.object as any;
  switch (event.type) {
    case 'checkout.session.completed':
      return typeof o.subscription === 'string' ? o.subscription : (o.subscription?.id ?? null);
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      return o.id;
    case 'invoice.paid':
    case 'invoice.payment_failed':
      return o.parent?.subscription_details?.subscription ?? o.subscription ?? null;
    default:
      return null;
  }
}

export default {
  async fetch(req: Request) {
    if (!stripe) return noStripe();
    const event = await read(stripe, req);
    if (!event) return json({ error: 'Bad signature' }, 400);
    // Play money never opens anything on the real copy, nor the other way round.
    if (event.livemode !== (COPY === 'real')) {
      await alert(
        'wrong-kind',
        `A ${event.livemode ? 'live' : 'sandbox'} message on the ${COPY} copy.`,
      );
      return json({ error: 'Not for this copy' }, 400);
    }

    const { data: seen } = await db
      .from('stripe_events')
      .select('id')
      .eq('id', event.id)
      .maybeSingle();
    if (seen) return json({ received: true, duplicate: true });

    const id = subscriptionOf(event);
    const apply = async (s: Stripe) => {
      if (id) await syncSubscription(s, db, id);
      // Refunds from Stripe's dashboard come by here too.
      if (event.type === 'charge.refunded') await squareUp(s, db, event.data.object.id);
      if (event.type === 'customer.updated')
        await cardChanged(s, event.data.object, event.data.previous_attributes);
      // From a creator's own account.
      if (event.account) await creatorsAccount(s, db, event);
      if (event.type.startsWith('charge.dispute.'))
        await disputed(s, db, event.type, event.data.object as Stripe.Dispute);
    };
    try {
      await apply(stripe).catch(async (e) => {
        // Another message about the same thing is at it this moment: after that one.
        if (e.code !== 'idempotency_key_in_use') throw e;
        await new Promise((next) => setTimeout(next, 3000));
        await apply(stripe!);
      });
    } catch (e) {
      // Not recorded as processed, so Stripe sends it again. After an hour somebody hears of it.
      const why = String((e as Error).message)
        .split('\n')[0]
        .slice(0, 200);
      console.error(event.type, event.id, why);
      if (Date.now() / 1000 - event.created > 3600)
        await alert(
          `message-${event.id}`,
          `A message from Stripe can't be applied (${event.type}, ${event.id}): ${why}`,
        );
      return json({ error: 'Not applied yet' }, 500);
    }
    await db.from('stripe_events').insert({ id: event.id });
    return json({ received: true });
  },
};
