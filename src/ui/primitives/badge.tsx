import type { LucideIcon } from 'lucide-react-native';
import { opticalPadding } from '../optical';
import { GlassFill } from './glass';
import { Icon } from './icon';
import { Text } from './text';

/**
 * Badge (design system registry): a 30px pill on media, always glass.
 * light: Paid. dark: Free. `small` is 24 high, for pictures three to a row.
 */
export type BadgeTone = 'light' | 'dark';

const PAD = 12;
const ICON = 16;

export type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  icon?: LucideIcon;
  small?: boolean;
};

export function Badge({ label, tone = 'light', icon, small = false }: BadgeProps) {
  const pad = small ? 8 : PAD;
  const dark = tone === 'dark';
  const ink = dark ? 'on-glass-dark' : 'on-glass';
  return (
    <GlassFill
      tone={tone}
      className={`${small ? 'h-6' : 'h-7.5'} self-start rounded-full`}
      contentClassName="flex-row items-center gap-1.25"
      contentStyle={{ paddingLeft: icon ? opticalPadding(pad, ICON) : pad, paddingRight: pad }}>
      {icon ? <Icon icon={icon} size={ICON} tone={ink} /> : null}
      {/* The pill keeps its size, so the word in it can grow only a little. */}
      <Text variant="badge" tone={ink} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
    </GlassFill>
  );
}
