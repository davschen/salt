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
