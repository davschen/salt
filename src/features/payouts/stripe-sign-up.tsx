import { Component, lazy, Suspense, type ReactNode } from 'react';

import type { PayoutSession } from '@/data';

export type StripeSignUpProps = {
  session: PayoutSession;
  /** Closed, finished or not. */
  onExit: () => void;
  /** It can't be shown here: Stripe's own page instead. */
  onFail: (why: string) => void;
};

/** Loaded only now: its native part throws at once in an app that doesn't have it. */
const Embedded = lazy(() => import('./embedded-sign-up'));

/** Stripe's sign-up, over everything. */
export function StripeSignUp(props: StripeSignUpProps) {
  return (
    <Catch onFail={props.onFail}>
      <Suspense fallback={null}>
        <Embedded {...props} />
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
