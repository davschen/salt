import {
  ConnectAccountOnboarding,
  ConnectComponentsProvider,
  loadConnectAndInitialize,
} from '@stripe/stripe-react-native';
import { useState } from 'react';
import { useCSSVariable } from 'uniwind';

import { payoutSession } from '@/data';

import type { StripeSignUpProps } from './stripe-sign-up';

/** The page inside is Stripe's web page, so Inter comes from the web too. */
const INTER = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap';

/** Stripe's sign-up in our look: our colours, Inter, our corners and pill buttons. */
export default function EmbeddedSignUp({ session, onExit, onFail }: StripeSignUpProps) {
  const appearance = useLook();
  const [connect] = useState(() => {
    // The first secret is here already; each works once.
    let first: string | null = session.secret;
    return loadConnectAndInitialize({
      publishableKey: session.key,
      fetchClientSecret: async () => {
        const secret = first ?? (await payoutSession())?.secret;
        first = null;
        if (!secret) throw new Error('No session');
        return secret;
      },
      fonts: [{ cssSrc: INTER }],
      appearance,
    });
  });
  return (
    <ConnectComponentsProvider connectInstance={connect}>
      <ConnectAccountOnboarding
        title="Set up payouts"
        onExit={onExit}
        onLoadError={({ error }) => onFail(error.message ?? error.type)}
      />
    </ConnectComponentsProvider>
  );
}

function useLook() {
  const [background, subtle, line, surface, text, muted, faint, action, onAction, actionLine] =
    useCSSVariable([
      '--color-background',
      '--color-background-subtle',
      '--color-background-strong',
      '--color-surface',
      '--color-text',
      '--color-text-muted',
      '--color-text-subtle',
      '--color-action',
      '--color-on-action',
      '--color-action-subtle',
    ]) as string[];
  const [second, onSecond, secondLine, danger] = useCSSVariable([
    '--color-secondary',
    '--color-on-secondary',
    '--color-secondary-subtle',
    '--color-danger',
  ]) as string[];
  return {
    overlays: 'dialog' as const,
    variables: {
      // For Stripe's page, which has none of our classes.
      // eslint-disable-next-line no-restricted-syntax
      fontFamily: 'Inter, sans-serif',
      fontSizeBase: '16px',
      borderRadius: '12px',
      formBorderRadius: '12px',
      // As round as it lets them be: pills, at their height.
      buttonBorderRadius: '24px',
      buttonPaddingX: '20px',
      buttonPaddingY: '12px',
      buttonLabelFontWeight: '500',
      colorPrimary: action,
      colorBackground: background,
      colorText: text,
      colorSecondaryText: muted,
      colorDanger: danger,
      colorBorder: line,
      offsetBackgroundColor: subtle,
      formBackgroundColor: surface,
      formHighlightColorBorder: action,
      formAccentColor: action,
      formPlaceholderTextColor: faint,
      actionPrimaryColorText: text,
      actionSecondaryColorText: muted,
      buttonPrimaryColorBackground: action,
      buttonPrimaryColorBorder: actionLine,
      buttonPrimaryColorText: onAction,
      buttonSecondaryColorBackground: second,
      buttonSecondaryColorBorder: secondLine,
      buttonSecondaryColorText: onSecond,
    },
  };
}
