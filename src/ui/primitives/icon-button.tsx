import type { LucideIcon } from 'lucide-react-native';
import { Pressable, type PressableProps } from 'react-native';

import { GlassFill } from './glass';
import { Icon, type IconSize } from './icon';
import type { TextTone } from './text';

/**
 * Round icon-only button, 36 across. Variants:
 * - plain: no fill, for solid backgrounds (top bar, tab bar)
 * - secondary: secondary fill with its subtle border
 * - glass: light translucent fill, for controls on video or photos (design system section 12).
 *   30 across, the same height as the badges that sit beside it.
 */
export type IconButtonVariant = 'plain' | 'secondary' | 'glass';

const VARIANT: Record<IconButtonVariant, { box: string; tone: TextTone }> = {
  plain: { box: 'border-transparent', tone: 'text' },
  secondary: { box: 'bg-secondary border-secondary-subtle', tone: 'on-secondary' },
  glass: { box: '', tone: 'on-glass' },
};

export type IconButtonProps = Omit<PressableProps, 'children' | 'disabled'> & {
  icon: LucideIcon;
  /** Required: there is no visible label. */
  label: string;
  variant?: IconButtonVariant;
  iconSize?: IconSize;
  filled?: boolean;
  /** Disabled (design system section 8): secondary fill, subtle icon; still takes taps for onPressDisabled. */
  disabled?: boolean;
  onPressDisabled?: () => void;
  className?: string;
};

export function IconButton({
  icon,
  label,
  variant = 'plain',
  iconSize = 20,
  filled,
  disabled = false,
  onPress,
  onPressDisabled,
  className,
  ...rest
}: IconButtonProps) {
  const v = disabled
    ? { box: 'bg-secondary border-secondary-subtle', tone: 'subtle' as const }
    : VARIANT[variant];
  const glyph = <Icon icon={icon} size={iconSize} tone={v.tone} filled={filled} />;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      onPress={disabled ? onPressDisabled : onPress}
      // Visual 36 (30 on media); hit area 44, the iOS minimum.
      hitSlop={variant === 'glass' ? 7 : 4}
      className={`items-center justify-center rounded-full ${variant === 'glass' ? 'h-7.5 w-7.5' : 'h-9 w-9 border'} ${v.box} ${className ?? ''}`}
      {...rest}>
      {variant === 'glass' ? (
        <GlassFill
          tone="light"
          className="h-7.5 w-7.5 rounded-full"
          contentClassName="items-center justify-center">
          {glyph}
        </GlassFill>
      ) : (
        glyph
      )}
    </Pressable>
  );
}
