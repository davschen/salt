import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { opticalPadding } from '../optical';
import { Icon } from './icon';
import { Text } from './text';

/**
 * Badge (design system registry): a 30px pill on media, always glass.
 * light: Paid, Pick. dark: Free.
 */
export type BadgeTone = 'light' | 'dark';

const PAD = 12;
const ICON = 16;

export type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  icon?: LucideIcon;
  /** A custom 16px glyph that isn't a Lucide icon (the claw mark). */
  glyph?: ReactNode;
};

export function Badge({ label, tone = 'light', icon, glyph }: BadgeProps) {
  const dark = tone === 'dark';
  const ink = dark ? 'on-glass-dark' : 'on-glass';
  const lead = Boolean(icon || glyph);
  return (
    <View
      className={`h-7.5 flex-row items-center gap-1.25 self-start rounded-full border ${
        dark ? 'bg-glass-dark border-glass-dark-subtle' : 'bg-glass border-glass-subtle'
      }`}
      style={{ paddingLeft: lead ? opticalPadding(PAD, ICON) : PAD, paddingRight: PAD }}>
      {icon ? <Icon icon={icon} size={ICON} tone={ink} /> : glyph}
      <Text variant="badge" tone={ink}>
        {label}
      </Text>
    </View>
  );
}
