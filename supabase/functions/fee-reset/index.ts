// Run every morning by pg_cron (migration founding_fee). Founding creators pay salt 0% until
// their fee_until date; Stripe keeps a subscription's fee from when it began, so the day after,
// this moves that creator's active subscriptions to the standard fee and the creator back to it.
// Safe to call any time: it only applies fees that are already due, once.
import { admin as db } from '../_shared/admin.ts';
import { alert } from '../_shared/alert.ts';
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
      const { data: subs, error: unread } = await db
        .from('subscriptions')
        .select('stripe_subscription_id')
        .eq('creator_id', creator.id)
        .not('stripe_subscription_id', 'is', null);
      let left = unread || (subs?.length && !stripe) ? 1 : 0;
      for (const { stripe_subscription_id: id } of (stripe && subs) || []) {
        try {
          // By what they pay, which isn't always the creator's price today.
          const { items } = await stripe!.subscriptions.retrieve(id);
          const cents = items.data[0]?.price.unit_amount;
          if (!cents) throw new Error('No price');
          await stripe!.subscriptions.update(id, {
            application_fee_percent: applicationFee(STANDARD_FEE, cents),
          });
          updated += 1;
        } catch (e) {
          // The others don't wait for this one.
          left += 1;
          await alert(
            `fee-${id}`,
            `The founding months are over, but ${id} still pays the old fee: ${String((e as Error).message).slice(0, 200)}`,
          );
        }
      }
      // Only once every subscription has moved, so what failed is tried again tomorrow.
      if (!left)
        await db.from('profiles').update({ fee_percent: STANDARD_FEE }).eq('id', creator.id);
    }
    return json({ creators: due?.length ?? 0, subscriptions: updated });
  },
};
