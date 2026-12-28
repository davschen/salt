// What somebody can subscribe to, and Stripe's page for it: the same from the app and from the web.
import type Stripe from 'npm:stripe@23.4.0';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.121.0';

import { LOOK, OPEN_FOR, WAYS } from './checkout.ts';
import { BANK, missingFrom } from './payout-needs.ts';
import { effectiveFee } from './pricing.ts';
import { renewalConsent } from './renewals.ts';
import { billing, COPY, pricesFor } from './stripe.ts';
import { termsOf } from './subscriptions.ts';

/** Whether Stripe can pay this creator right now, asked at this moment. */
async function canBePaid(s: Stripe, account: string) {
  const now = await s.v2.core.accounts.retrieve(account, {
    include: ['configuration.recipient', 'requirements'],
  });
  const status =
    now.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status;
  return status === 'active' && !missingFrom(now.requirements?.entries).includes(BANK);
}

export type Offer = {
  cents: number;
  /** The free days this creator gives, for who hasn't had them. */
  trialDays: number;
  /** Salt's part, in percent. */
  fee: number;
  /** Null only on the test copy, where Salt keeps test money of who can't be paid. */
  account: string | null;
  price: string;
};

/** What this creator sells now, or why nothing: `nothing` to subscribe to, or they can't be paid (`unpaid`). */
export async function offerOf(
  s: Stripe,
  db: SupabaseClient,
  creatorId: string,
  /** An owner looking at their own page on the test copy needs no payouts to try it. */
  trying = false,
): Promise<Offer | 'nothing' | 'unpaid'> {
  const { data: creator } = await db
    .from('profiles')
    .select('id,name,price_cents,trial_days,fee_percent,fee_until,demo')
    .eq('id', creatorId)
    .maybeSingle();
  const { count } = await db
    .from('recipes')
    .select('id', { count: 'exact', head: true })
    .match({ creator_id: creatorId, access: 'paid' });
  if (!creator || !count) return 'nothing';

  const { stripe_account_id: account } = await billing(db, creatorId);
  // Real creators are paid through their connected account. Demo creators have none: on the test copy
  // salt keeps the test payment, on the real one nobody pays them.
  const kept = (creator.demo || (trying && !account)) && COPY === 'test';
  if (!kept && !(account && (await canBePaid(s, account)))) {
    await db.from('profiles').update({ payouts_ready: false }).eq('id', creatorId);
    return 'unpaid';
  }
  const { month } = await pricesFor(
    s,
    db,
    creator as { id: string; name: string; price_cents: number },
  );
  return {
    ...{ price: month, cents: creator.price_cents, trialDays: creator.trial_days ?? 0 },
    // Founding creators pay 0% until their date; fee-reset moves their subscriptions to 10% after.
    fee: effectiveFee(
      creator.fee_percent ?? 10,
      creator.fee_until ?? null,
      new Date().toISOString().slice(0, 10),
    ),
    account: kept ? null : account,
  };
}

/** Everything about a checkout but who pays and where they go after. */
export const checkoutOf = (o: Offer, trial: number, meta: Record<string, string>) => ({
  mode: 'subscription' as const,
  // On by default in new Stripe accounts, and can't pass money on to a creator.
  managed_payments: { enabled: false },
  allowed_payment_method_types: WAYS,
  // The price is in dollars, wherever the card is from.
  adaptive_pricing: { enabled: false },
  expires_at: Math.floor(Date.now() / 1000) + OPEN_FOR,
  branding_settings: LOOK,
  line_items: [{ price: o.price, quantity: 1 }],
  // California wants a yes to renewing, apart from paying. Stripe keeps the answer on the session.
  consent_collection: { terms_of_service: 'required' as const },
  custom_text: { terms_of_service_acceptance: { message: renewalConsent(o.cents, trial) } },
  metadata: meta,
  subscription_data: termsOf({ meta, trial, fee: o.fee, cents: o.cents, account: o.account }),
});
