// Money back to a fan, and the creator's part of it back from the creator: a refund from here, one made in Stripe's
// dashboard, or a dispute. Salt gives its fee back; what Stripe took for the payment, and $15 for a dispute, Salt pays.
import type Stripe from 'npm:stripe@23.4.0';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.121.0';

import { alert } from './alert.ts';

const idOf = (thing: string | { id: string } | null | undefined) =>
  typeof thing === 'string' ? thing : (thing?.id ?? null);
/** Stripe answers a repeated key with what it said the first time, also when that was no: a new one each hour. */
const hourly = (key: string) => `${key}-${new Date().toISOString().slice(0, 13)}`;
const why = (e: unknown) =>
  String((e as Error).message)
    .split('\n')[0]
    .slice(0, 300);

/**
 * Gives a payment back, whole or in part (`cents`). Answers who got what, in cents; null when all of it was back already.
 * `key` makes the same refund asked for twice one refund.
 */
export async function refund(
  s: Stripe,
  payment: string,
  { why: reason, cents, key }: { why: string; cents?: number; key?: string },
) {
  const { latest_charge } = await s.paymentIntents.retrieve(payment, { expand: ['latest_charge'] });
  const charge = latest_charge as Stripe.Charge | null;
  if (!charge?.paid) throw new Error('Nothing was paid');
  if (key)
    for await (const before of s.refunds.list({ payment_intent: payment }))
      if (before.metadata?.key === key)
        return shares(charge, before, Boolean(before.transfer_reversal));
  if (charge.refunded) return null;
  // Stripe refuses these for a payment that had no creator's part (demo creators).
  const theirs = Boolean(idOf(charge.transfer));
  const fee = Boolean(idOf(charge.application_fee));
  const give = (withCreator: boolean) =>
    s.refunds.create(
      {
        ...{ payment_intent: payment, metadata: { why: reason, ...(key && { key }) } },
        ...(cents && { amount: cents }),
        ...(withCreator && { reverse_transfer: true, refund_application_fee: fee }),
      },
      {
        idempotencyKey: hourly(`refund-${key ?? `${payment}-${cents ?? 'whole'}`}-${withCreator}`),
      },
    );
  let done: Stripe.Refund;
  let reversed = theirs;
  try {
    done = await give(theirs);
  } catch (e) {
    // The creator's balance is too small: the fan doesn't wait for that. `squareUp` gets their part later.
    if (!theirs || !/insufficient|balance/i.test(`${(e as { code?: string }).code} ${why(e)}`))
      throw e;
    done = await give(false);
    reversed = false;
  }
  return shares(charge, done, reversed);
}

/** Who got what of a refund. Stripe's own fees stay with Stripe, and Salt has paid them. */
function shares(charge: Stripe.Charge, { amount }: Stripe.Refund, reversed: boolean) {
  const fee = (charge.application_fee_amount ?? 0) * (amount / charge.amount);
  const creators = reversed ? amount - Math.round(fee) : 0;
  return { fan: amount, creator: -creators, salt: creators - amount };
}

/**
 * Makes the creator's part follow the fan's: as much of the transfer back as went back to the fan, by refund or by dispute.
 * Safe at any time and twice. Answers whether it's settled.
 */
export async function squareUp(s: Stripe, db: SupabaseClient, id: string): Promise<boolean> {
  const charge = await s.charges.retrieve(id, { expand: ['transfer', 'application_fee'] });
  const transfer = charge.transfer as Stripe.Transfer | null | undefined;
  // Salt kept it all: nobody to get it from.
  if (!transfer) return true;

  // What the bank took for disputes; back at 0 when it was given back.
  let disputed = 0;
  if (charge.disputed)
    for await (const d of s.disputes.list({ charge: id }))
      disputed -= d.balance_transactions.reduce((sum, t) => sum + t.amount, 0);
  const lost = Math.min(charge.amount, charge.amount_refunded + Math.max(0, disputed));
  const due = Math.round((transfer.amount * lost) / charge.amount);

  const keep = async (now: Stripe.Transfer, settled: boolean, again: string | null = null) => {
    const fee = await feeBack(s, charge);
    const { error } = await db.rpc('keep_money_back', {
      row_: {
        ...{ charge: id, account: idOf(transfer.destination), disputed: Boolean(charge.disputed) },
        // Sent again after a dispute was won: nothing is missing.
        ...{ cents: again || lost === 0 ? 0 : now.amount_reversed - fee, settled, again },
      },
    });
    if (error) throw error;
  };

  if (transfer.amount_reversed < due) {
    try {
      await s.transfers.createReversal(
        transfer.id,
        {
          amount: due - transfer.amount_reversed,
          refund_application_fee: Boolean(idOf(charge.application_fee)),
        },
        { idempotencyKey: hourly(`back-${id}-${transfer.amount_reversed}-${due}`) },
      );
    } catch (e) {
      await keep(transfer, false);
      await alert(
        `reversal-${id}`,
        `${id} went back to the fan, but the creator's part didn't come back yet: ${why(e)} It's tried again every night.`,
      );
      return false;
    }
    await keep(await s.transfers.retrieve(transfer.id), true);
    return true;
  }

  if (charge.disputed && transfer.amount_reversed > due && lost === 0) {
    // Won: what the creator gave goes to them again, once.
    const { data: sent, error } = await db.rpc('sent_again', { of_charge: id });
    if (error) throw error;
    const amount = transfer.amount_reversed - (await feeBack(s, charge));
    const group = `won-${id}`;
    try {
      let again = sent as string | null;
      // Sent, but we never heard.
      if (!again) for await (const t of s.transfers.list({ transfer_group: group })) again = t.id;
      again ??= (
        await s.transfers.create(
          {
            ...{ amount, currency: charge.currency, destination: idOf(transfer.destination)! },
            transfer_group: group,
          },
          { idempotencyKey: hourly(group) },
        )
      ).id;
      await keep(transfer, true, again);
    } catch (e) {
      await keep(transfer, false);
      await alert(
        `again-${id}`,
        `The dispute on ${id} was won, but the creator hasn't got their part again yet: ${why(e)} It's tried again every night.`,
      );
      return false;
    }
    return true;
  }
  if (transfer.amount_reversed) await keep(transfer, true);
  return true;
}

/** How much of its fee Salt has given back on this payment. */
async function feeBack(s: Stripe, charge: Stripe.Charge) {
  const id = idOf(charge.application_fee);
  return id ? (await s.applicationFees.retrieve(id)).amount_refunded : 0;
}
