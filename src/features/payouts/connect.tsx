import {
  ConnectComponentsProvider,
  initStripe,
  loadConnectAndInitialize,
} from '@stripe/stripe-react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { useCSSVariable } from 'uniwind';

import { errorText, payoutSession, type PayoutSession } from '@/data';

import type { StripePayoutsProps } from './stripe-parts';

/** The page inside is Stripe's web page, so Inter comes from the web too. */
const INTER = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap';

/** Where a bank's own app comes back to. Expo Go doesn't have our scheme. */
const urlScheme =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ? undefined : 'salt';

/**
 * Round one of Stripe's parts. Choosing a bank opens a native sheet, which knows the key only from
 * `initStripe`: without it every bank fails, and only their page hears about it (2026-12-25).
 */
export function Connected({
  session,
  manage,
  onFail,
  children,
}: StripePayoutsProps & { manage?: boolean; children: ReactNode }) {
  const connect = useConnect(session, onFail, manage);
  const [ready, setReady] = useState(false);
  const failed = useEffectEvent(onFail);
  useEffect(() => {
    let here = true;
    initStripe({ publishableKey: session.key, urlScheme }).then(
      () => here && setReady(true),
      (e: unknown) => here && failed(errorText(e)),
    );
    return () => {
      here = false;
    };
  }, [session.key]);
  return ready ? (
    <ConnectComponentsProvider connectInstance={connect}>{children}</ConnectComponentsProvider>
  ) : null;
}

/**
 * Stripe's own parts in our look: our colours, Inter, our corners and pill buttons. `manage`: payouts
 * and the bank account, instead of the sign-up.
 */
function useConnect(session: PayoutSession, onFail: (why: string) => void, manage = false) {
  const appearance = useLook();
  const [connect] = useState(() => {
    // The first secret is here already; each works once.
    let first: string | null = session.secret;
    return loadConnectAndInitialize({
      publishableKey: session.key,
      fetchClientSecret: async () => {
        const again = () =>
          payoutSession(manage).catch((e: unknown) => {
            // Open so long that it needs a new one, and for the bank a new code: start again.
            onFail(errorText(e));
            throw e;
          });
        const secret = first ?? (await again())?.secret;
        first = null;
        if (!secret) throw new Error('No session');
        return secret;
      },
      fonts: [{ cssSrc: INTER }],
      appearance,
    });
  });
  return connect;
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
