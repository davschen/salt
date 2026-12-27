import { Component, lazy, Suspense, type ReactNode } from 'react';

import type { PayoutSession } from '@/data';

export type StripeSignUpProps = {
  session: PayoutSession;
  /** False closes it; `onGone` once it has left the screen (iOS). */
  open: boolean;
  /** It's on the screen. */
  onUp: () => void;
  /** Stripe's page in it has begun to load. */
  onBegun: () => void;
  onGone: () => void;
  /** Stripe's page is over: ours, `Checking`, is up in its place until it closes. */
  checking: boolean;
  /** Stripe's page ended, finished or not. */
  onExit: () => void;
  /** The ✕. */
  onClose: () => void;
  /** It can't be shown here: Stripe's own page instead. */
  onFail: (why: string) => void;
};

export type StripePayoutsProps = Pick<StripeSignUpProps, 'session' | 'onFail'>;

/** Loaded only now: their native part throws at once in an app that doesn't have it. */
const EmbeddedSignUp = lazy(() => import('./embedded-sign-up'));
const EmbeddedPayouts = lazy(() => import('./embedded-payouts'));

/** Stripe's sign-up, over everything. */
export function StripeSignUp(props: StripeSignUpProps) {
  return (
    <Catch onFail={props.onFail}>
      <Suspense fallback={null}>
        <EmbeddedSignUp {...props} />
      </Suspense>
    </Catch>
  );
}

/** Their payouts and bank account, filling its place. */
export function StripePayouts(props: StripePayoutsProps) {
  return (
    <Catch onFail={props.onFail}>
      <Suspense fallback={null}>
        <EmbeddedPayouts {...props} />
      </Suspense>
    </Catch>
  );
}

class Catch extends Component<{ onFail: (why: string) => void; children: ReactNode }> {
  state = { broken: false };
  static getDerivedStateFromError = () => ({ broken: true });
  componentDidCatch(e: Error) {
    this.props.onFail(e.message);
  }
  render() {
    return this.state.broken ? null : this.props.children;
  }
}
