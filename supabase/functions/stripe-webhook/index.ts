// Stripe tells us about payments here. Every event is verified, applied once, and the
// subscription is re-read from Stripe, so duplicate or out-of-order events can't leave stale access.
import { createClient } from 'npm:@supabase/supabase-js@2';
import Stripe from 'npm:stripe@18';

import { json, stripe, syncSubscription } from '../_shared/stripe.ts';

const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '';
const db = createClient(
  Deno.env.get('SUPABASE_URL')!,
  JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ??
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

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
    if (!stripe || !secret) return json({ error: 'Stripe is not configured' }, 503);
    let event: Stripe.Event;
    try {
      event = await stripe.webhooks.constructEventAsync(
        await req.text(),
        req.headers.get('stripe-signature') ?? '',
        secret,
        undefined,
        Stripe.createSubtleCryptoProvider(),
      );
    } catch {
      return json({ error: 'Bad signature' }, 400);
    }

    const { data: seen } = await db
      .from('stripe_events')
      .select('id')
      .eq('id', event.id)
      .maybeSingle();
    if (seen) return json({ received: true, duplicate: true });

    const id = subscriptionOf(event);
    try {
      if (id) await syncSubscription(stripe, db, id);
    } catch (e) {
      // Not recorded as processed, so Stripe retries.
      console.error(event.type, event.id, e);
      return json({ error: 'Not applied yet' }, 500);
    }
    await db.from('stripe_events').insert({ id: event.id });
    return json({ received: true });
  },
};
