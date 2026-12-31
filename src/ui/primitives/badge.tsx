import type { LucideIcon } from 'lucide-react-native';
import { opticalPadding } from '../optical';
import { GlassFill } from './glass';
import { Icon } from './icon';
import { Text } from './text';

/**
 * Badge (design system registry): a 30px pill on media, always glass.
 * light: Paid. dark: Free.
 */
export type BadgeTone = 'light' | 'dark';

const PAD = 12;
const ICON = 16;

export type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  icon?: LucideIcon;
};

export function Badge({ label, tone = 'light', icon }: BadgeProps) {
  const dark = tone === 'dark';
  const ink = dark ? 'on-glass-dark' : 'on-glass';
  return (
    <GlassFill
      tone={tone}
      className="h-7.5 self-start rounded-full"
      contentClassName="flex-row items-center gap-1.25"
      contentStyle={{ paddingLeft: icon ? opticalPadding(PAD, ICON) : PAD, paddingRight: PAD }}>
      {icon ? <Icon icon={icon} size={ICON} tone={ink} /> : null}
      <Text variant="badge" tone={ink}>
        {label}
      </Text>
    </GlassFill>
  );
}
