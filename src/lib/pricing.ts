/** A year costs eight months: annual plans mean one card fee instead of twelve, and fans stay. */
export const YEAR_IN_MONTHS = 8;

/** The monthly price a creator can set, in whole dollars (the database holds 100 to 10000 cents). */
export const MIN_PRICE = 1;
export const MAX_PRICE = 100;

/** Free trial lengths a creator can offer, in days (0: none). */
export const TRIALS = [0, 7, 14] as const;

/** "12" → 12; anything that isn't a whole number of dollars from 1 to 100 → null. */
export function parsePrice(text: string): number | null {
  const clean = text.trim().replace(/^\$/, '');
  if (!/^\d+$/.test(clean)) return null;
  const n = Number(clean);
  return n >= MIN_PRICE && n <= MAX_PRICE ? n : null;
}

/** "7 days free, then " for a trial; "" without one. */
export const trialLead = (days: number) => (days > 0 ? `${days} days free, then ` : '');
