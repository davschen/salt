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

/** Stripe takes corners up to 24. */
const ROUNDEST = 24;
/** Around the words, so that a button and a field are 48 high: our medium button, a pill at their roundest. */
const HIGH = '11px';
const px = (size: string | number | undefined, most = Infinity) => {
  const n = parseFloat(String(size));
  return Number.isNaN(n) ? undefined : `${Math.min(n, most)}px`;
};
/** Stripe takes no `#rrggbbaa`. */
const see = (hex: string, much: number) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${much})`;
};

/**
 * Tried on Stripe's own preview, light and dark, at phone size (docs.stripe.com/connect/customize-connect-embedded-components).
 * One padding goes for all buttons: as high as our large one, every small "Edit" becomes a blob.
 */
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
  const [second, onSecond, secondLine, danger, scrim] = useCSSVariable([
    '--color-secondary',
    '--color-on-secondary',
    '--color-secondary-subtle',
    '--color-danger',
    '--color-scrim',
  ]) as string[];
  const [heading, subheading, body, label, caption, corner, sheet] = useCSSVariable([
    '--text-heading',
    '--text-subheading',
    '--text-body',
    '--text-label',
    '--text-caption',
    '--radius-md',
    '--radius-xl',
  ]);
  const medium = '500';
  return {
    overlays: 'dialog' as const,
    variables: {
      // For Stripe's page, which has none of our classes.
      // eslint-disable-next-line no-restricted-syntax
      fontFamily: 'Inter, sans-serif',
      fontSizeBase: px(body),
      spacingUnit: '10px',
      borderRadius: px(corner),
      formBorderRadius: px(corner),
      overlayBorderRadius: px(sheet, ROUNDEST),
      overlayBackdropColor: see(scrim, 0.42),

      headingXlFontSize: px(heading),
      headingXlFontWeight: medium,
      headingLgFontSize: px(subheading),
      headingLgFontWeight: medium,
      headingMdFontSize: px(body),
      headingMdFontWeight: medium,
      headingSmFontSize: px(body),
      headingSmFontWeight: medium,
      headingXsFontSize: px(label),
      headingXsFontWeight: medium,
      bodyMdFontSize: px(body),
      bodySmFontSize: px(label),
      labelMdFontSize: px(label),
      labelMdFontWeight: medium,
      labelSmFontSize: px(caption),

      colorPrimary: action,
      colorBackground: background,
      colorText: text,
      colorSecondaryText: muted,
      colorDanger: danger,
      colorBorder: line,
      offsetBackgroundColor: subtle,

      inputFieldPaddingX: '14px',
      inputFieldPaddingY: HIGH,
      formBackgroundColor: surface,
      formHighlightColorBorder: action,
      formAccentColor: action,
      formPlaceholderTextColor: faint,

      actionPrimaryColorText: text,
      actionPrimaryTextDecorationLine: 'underline',
      actionSecondaryColorText: muted,

      buttonBorderRadius: `${ROUNDEST}px`,
      buttonPaddingX: '20px',
      buttonPaddingY: HIGH,
      buttonLabelFontSize: px(body),
      buttonLabelFontWeight: medium,
      buttonPrimaryColorBackground: action,
      buttonPrimaryColorBorder: actionLine,
      buttonPrimaryColorText: onAction,
      buttonSecondaryColorBackground: second,
      buttonSecondaryColorBorder: secondLine,
      buttonSecondaryColorText: onSecond,
      buttonDangerColorBackground: second,
      buttonDangerColorBorder: secondLine,
      buttonDangerColorText: danger,

      badgeBorderRadius: `${ROUNDEST}px`,
      badgeLabelFontSize: px(caption),
      badgeLabelFontWeight: medium,
      badgeNeutralColorBackground: second,
      badgeNeutralColorBorder: secondLine,
      badgeNeutralColorText: onSecond,
      badgeSuccessColorBackground: second,
      badgeSuccessColorBorder: secondLine,
      badgeSuccessColorText: onSecond,
      badgeWarningColorBackground: second,
      badgeWarningColorBorder: secondLine,
      badgeWarningColorText: onSecond,
      badgeDangerColorBackground: second,
      badgeDangerColorBorder: secondLine,
      badgeDangerColorText: danger,
    },
  };
}
