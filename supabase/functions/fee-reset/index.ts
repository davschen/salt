// Run every morning by pg_cron (migration founding_fee). Founding creators pay salt 0% until
// their fee_until date; Stripe keeps a subscription's fee from when it began, so the day after,
// this moves that creator's active subscriptions to the standard fee and the creator back to it.
// Safe to call any time: it only applies fees that are already due, once.
import { admin as db } from '../_shared/admin.ts';
import { applicationFee, effectiveFee, STANDARD_FEE } from '../_shared/pricing.ts';
import { json, stripe } from '../_shared/stripe.ts';

export default {
  async fetch() {
    const today = new Date().toISOString().slice(0, 10);
    const { data: due, error } = await db
      .from('profiles')
      .select('id,fee_percent,fee_until')
      .lt('fee_percent', STANDARD_FEE)
      .lt('fee_until', today);
    if (error) return json({ error: error.message }, 500);

    let updated = 0;
    for (const creator of due ?? []) {
      if (effectiveFee(creator.fee_percent, creator.fee_until, today) !== STANDARD_FEE) continue;
      const { data: subs } = await db
        .from('subscriptions')
        .select('stripe_subscription_id')
        .eq('creator_id', creator.id)
        .not('stripe_subscription_id', 'is', null);
      for (const sub of subs ?? []) {
        if (!stripe) break;
        // By what they pay, which isn't always the creator's price today.
        const { items } = await stripe.subscriptions.retrieve(sub.stripe_subscription_id);
        const cents = items.data[0]?.price.unit_amount;
        if (!cents) throw new Error(`No price on ${sub.stripe_subscription_id}`);
        await stripe.subscriptions.update(sub.stripe_subscription_id, {
          application_fee_percent: applicationFee(STANDARD_FEE, cents),
        });
        updated += 1;
      }
      // Only once every subscription has moved, so a failure is retried tomorrow.
      await db.from('profiles').update({ fee_percent: STANDARD_FEE }).eq('id', creator.id);
    }
    return json({ creators: due?.length ?? 0, subscriptions: updated });
  },
};
