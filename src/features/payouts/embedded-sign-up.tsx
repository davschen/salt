import { ConnectAccountOnboarding, ConnectComponentsProvider } from '@stripe/stripe-react-native';

import { useConnect } from './connect';
import type { StripeSignUpProps } from './stripe-parts';

/** Stripe's sign-up, over everything. */
export default function EmbeddedSignUp({ session, onExit, onFail }: StripeSignUpProps) {
  return (
    <ConnectComponentsProvider connectInstance={useConnect(session)}>
      <ConnectAccountOnboarding
        title="Set up payouts"
        onExit={onExit}
        onLoadError={({ error }) => onFail(error.message ?? error.type)}
      />
    </ConnectComponentsProvider>
  );
}
