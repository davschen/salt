/** What Stripe still needs from a creator, by its own names for it, in words for them. */
const WORDS: [about: RegExp, words: string][] = [
  [/external_account|payout_method/, 'a bank account'],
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
  entries: { description: string; awaiting_action_from?: string }[] | undefined,
): string[] {
  const needs = (entries ?? [])
    .filter((e) => e.awaiting_action_from !== 'stripe')
    .map((e) => WORDS.find(([about]) => about.test(e.description))?.[1] ?? 'a few more details');
  return [...new Set(needs)];
}
