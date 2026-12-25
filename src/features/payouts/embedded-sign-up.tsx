import { ConnectAccountOnboarding } from '@stripe/stripe-react-native';

import { Connected } from './connect';
import type { StripeSignUpProps } from './stripe-parts';

/** Stripe's sign-up, over everything. */
export default function EmbeddedSignUp({ session, onExit, onFail }: StripeSignUpProps) {
  return (
    <Connected session={session} onFail={onFail}>
      <ConnectAccountOnboarding
        title="Set up payouts"
        onExit={onExit}
        onLoadError={({ error }) => onFail(error.message ?? error.type)}
      />
    </Connected>
  );
}
