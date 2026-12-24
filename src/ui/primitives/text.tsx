import type { ReactNode } from 'react';
import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { serifStyle } from '../optical';

/** Type styles from tokens.css. Serif styles (display, title, wordmark) get the optical inset. */
export type TextVariant =
  | 'display'
  | 'title'
  | 'wordmark'
  | 'heading'
  | 'subheading'
  | 'stat'
  | 'body'
  | 'body-strong'
  | 'label'
  | 'label-regular'
  | 'caption'
  | 'badge'
  | 'button'
  | 'button-sm';

export type TextTone =
  | 'text'
  | 'muted'
  | 'subtle'
  | 'danger'
  | 'like'
  | 'subscriber'
  | 'on-action'
  | 'on-secondary'
  | 'on-glass'
  | 'on-glass-dark';

const VARIANT: Record<TextVariant, string> = {
  display: 'font-display text-display uppercase',
  title: 'font-display text-title uppercase',
  wordmark: 'font-display text-wordmark',
  heading: 'font-heading text-heading',
  subheading: 'font-heading text-subheading',
  stat: 'font-body text-stat',
  body: 'font-body text-body',
  'body-strong': 'font-body-strong text-body',
  label: 'font-label text-label',
  // Beside a label, as big but lighter.
  'label-regular': 'font-body text-label',
  caption: 'font-body text-caption',
  badge: 'font-label text-badge',
  button: 'font-button text-body',
  'button-sm': 'font-button text-label',
};

const TONE: Record<TextTone, string> = {
  text: 'text-text',
  muted: 'text-text-muted',
  subtle: 'text-text-subtle',
  danger: 'text-danger',
  like: 'text-like',
  subscriber: 'text-subscriber',
  'on-action': 'text-on-action',
  'on-secondary': 'text-on-secondary',
  'on-glass': 'text-on-glass',
  'on-glass-dark': 'text-on-glass-dark',
};

/** Font sizes of the serif styles, for serifStyle (must match tokens.css). */
const SERIF_SIZE: Partial<Record<TextVariant, number>> = { display: 68, title: 44, wordmark: 32 };

export type TextProps = Omit<RNTextProps, 'children'> & {
  variant?: TextVariant;
  tone?: TextTone;
  /** Extra layout classes only (margins, flex). Never colors or type: use variant and tone. */
  className?: string;
  children?: ReactNode;
};

export function Text({ variant = 'body', tone = 'text', className, style, ...rest }: TextProps) {
  const serif = SERIF_SIZE[variant];
  return (
    <RNText
      className={`${VARIANT[variant]} ${TONE[tone]} ${className ?? ''}`}
      style={serif ? [serifStyle(serif), style] : style}
      // No last line with a single word on it.
      lineBreakStrategyIOS="push-out"
      textBreakStrategy="balanced"
      {...rest}
    />
  );
}
