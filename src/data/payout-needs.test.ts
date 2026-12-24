/// <reference types="jest" />
import { missingFrom } from '../../supabase/functions/_shared/payout-needs';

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
