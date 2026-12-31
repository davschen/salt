// Pricing rules shared by the payment functions; plain TypeScript, so Jest tests them too.

/** Trial lengths a creator can offer, in days (0: none). */
export const TRIAL_DAYS = [0, 7, 14] as const;

/**
 * Days of free trial for a new checkout: the creator's trial, unless the fan has subscribed to
 * this creator before (any earlier subscription, trial or not), in which case none.
 */
export function trialDaysFor(creatorTrialDays: number, subscribedBefore: boolean): number {
  if (subscribedBefore) return 0;
  return (TRIAL_DAYS as readonly number[]).includes(creatorTrialDays) ? creatorTrialDays : 0;
}

/** salt's usual fee, in percent. */
export const STANDARD_FEE = 10;

/**
 * The fee salt takes from a creator today: their own (0 for founding creators) while today is on
 * or before `feeUntil`, else the standard 10%. Days are "YYYY-MM-DD" strings (UTC on the server).
 */
export function effectiveFee(feePercent: number, feeUntil: string | null, today: string): number {
  return feeUntil && today <= feeUntil ? feePercent : STANDARD_FEE;
}

/**
 * What Stripe takes of a payment, from salt's side of it (US cards): 2.9% and 30 cents for the card,
 * 0.7% for the subscription. A card from abroad costs 1.5% more: that stays salt's.
 */
const STRIPE = { percent: 2.9 + 0.7, cents: 30 };

/**
 * The percent of a payment that stays with salt: its own fee and what Stripe takes from salt for it,
 * so creators pay the card fees, as they're told. 30 cents weighs more on a small price, so each
 * price has its own. Rounded up to two decimals, the most Stripe takes.
 */
export function applicationFee(saltFee: number, cents: number): number {
  const percent = saltFee + STRIPE.percent + (STRIPE.cents / cents) * 100;
  return Math.min(100, Math.ceil(Math.round(percent * 1e6) / 1e4) / 100);
}

/** What reaches the creator of a payment, in cents. */
export const creatorGets = (saltFee: number, cents: number) =>
  cents - Math.round((cents * applicationFee(saltFee, cents)) / 100);
