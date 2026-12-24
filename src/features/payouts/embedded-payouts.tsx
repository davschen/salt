import { ConnectComponentsProvider, ConnectPayouts } from '@stripe/stripe-react-native';

import { useConnect } from './connect';
import type { StripePayoutsProps } from './stripe-parts';

/** What's been paid out and when, and the bank account: Stripe's page, filling its place. */
export default function EmbeddedPayouts({ session, onFail }: StripePayoutsProps) {
  return (
    <ConnectComponentsProvider connectInstance={useConnect(session, true)}>
      <ConnectPayouts
        style={FILL}
        onLoadError={({ error }) => onFail(error.message ?? error.type)}
      />
    </ConnectComponentsProvider>
  );
}
const FILL = { flex: 1 };
