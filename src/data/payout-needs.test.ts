/// <reference types="jest" />
import {
  isMonthly,
  missingFrom,
  MONTHLY,
  nextPayout,
} from '../../supabase/functions/_shared/payout-needs';

it('says what Stripe still needs in plain words, each once', () => {
  expect(
    missingFrom([
      { description: 'external_account' },
      { description: 'identity.individual.given_name' },
      { description: 'identity.individual.surname' },
      { description: 'identity.individual.address.line1' },
      { description: 'something.new' },
      { description: 'identity.phone', minimum_deadline: { status: 'eventually_due' } },
      { description: 'identity.individual.id_numbers', awaiting_action_from: 'stripe' },
    ]),
  ).toEqual(['a bank account', 'your legal name', 'your address', 'a few more details']);
  expect(missingFrom(undefined)).toEqual([]);
});

it('pays once a month, on the 1st', () => {
  expect(isMonthly(MONTHLY)).toBe(true);
  for (const other of [null, { interval: 'daily' }, { ...MONTHLY, monthly_payout_days: [1, 15] }])
    expect(isMonthly(other)).toBe(false);
  expect(nextPayout(new Date('2026-12-26T18:00:00Z'))).toBe('2027-01-01');
  expect(nextPayout(new Date('2027-01-01T00:30:00Z'))).toBe('2027-02-01');
});
