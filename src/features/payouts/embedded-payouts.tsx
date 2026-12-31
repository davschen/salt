import { ConnectPayouts } from '@stripe/stripe-react-native';

import { Connected } from './connect';
import type { StripePayoutsProps } from './stripe-parts';

/** What's been paid out and when, and the bank account: Stripe's page, filling its place. */
export default function EmbeddedPayouts({ session, onFail }: StripePayoutsProps) {
  return (
    <Connected session={session} manage onFail={onFail}>
      <ConnectPayouts
        style={FILL}
        onLoadError={({ error }) => onFail(error.message ?? error.type)}
      />
    </Connected>
  );
}
const FILL = { flex: 1 };
