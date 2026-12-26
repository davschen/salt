export const BANK = 'a bank account';
/** What Stripe still needs from a creator, by its own names for it, in words for them. */
const WORDS: [about: RegExp, words: string][] = [
  [/external_account|payout_method/, BANK],
  [/document/, 'a photo of your ID'],
  [/id_number|ssn/, 'your SSN'],
  [/date_of_birth|\bdob\b/, 'your date of birth'],
  [/address/, 'your address'],
  [/given_name|surname|first_name|last_name/, 'your legal name'],
  [/phone/, 'your phone number'],
  [/email/, 'your email'],
  [/terms_of_service|tos_acceptance/, 'your agreement to Stripe’s terms'],
];

/** Each once, nothing twice said; what only Stripe can do isn't in it. */
export function missingFrom(
  entries:
    | {
        description: string;
        awaiting_action_from?: string;
        minimum_deadline?: { status: string };
      }[]
    | undefined,
): string[] {
  const needs = (entries ?? [])
    .filter((e) => e.awaiting_action_from !== 'stripe')
    // Not yet: Stripe asks when it's time.
    .filter((e) => e.minimum_deadline?.status !== 'eventually_due')
    .map((e) => WORDS.find(([about]) => about.test(e.description))?.[1] ?? 'a few more details');
  return [...new Set(needs)];
}

/** Creators are paid once a month, on the 1st (owner, 2026-12-26): every payout costs salt 25 cents and 0.25%. */
export const MONTHLY = { interval: 'monthly', monthly_payout_days: [1] };
type Schedule = { interval?: string | null; monthly_payout_days?: number[] } | null | undefined;
export const isMonthly = (s: Schedule) =>
  s?.interval === 'monthly' && s.monthly_payout_days?.join() === '1';

/** The next 1st after this day, "2027-01-01". On a weekend or a holiday the bank gets it a little later. */
export const nextPayout = (now: Date) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString().slice(0, 10);
