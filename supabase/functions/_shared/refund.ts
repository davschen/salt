// Money back to a fan. The one way it's done: the creator's part comes back from the creator, and Salt gives its fee back.
import type Stripe from 'npm:stripe@23';

const idOf = (thing: string | { id: string } | null | undefined) =>
  typeof thing === 'string' ? thing : (thing?.id ?? null);

/** Gives a payment back, whole or in part (`cents`). Whole a second time changes nothing. */
export async function refund(
  s: Stripe,
  payment: string,
  { why, cents }: { why: string; cents?: number },
) {
  const { latest_charge } = await s.paymentIntents.retrieve(payment, { expand: ['latest_charge'] });
  const charge = latest_charge as Stripe.Charge | null;
  if (!charge || charge.refunded) return null;
  return s.refunds.create(
    {
      ...{ payment_intent: payment, metadata: { why } },
      ...(cents && { amount: cents }),
      // Stripe refuses these for a payment that had no creator's part (demo creators).
      ...(idOf(charge.transfer) && { reverse_transfer: true }),
      ...(idOf(charge.application_fee) && { refund_application_fee: true }),
    },
    { idempotencyKey: `refund-${payment}-${charge.amount_refunded}-${cents ?? 'whole'}` },
  );
}
