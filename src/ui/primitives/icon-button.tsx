import type { LucideIcon } from 'lucide-react-native';
import { Pressable, View, type PressableProps } from 'react-native';

import { haptic, type HapticKind } from '../haptics';
import { PRESSED_SCALE, usePressed } from '../press';

import { GlassFill } from './glass';
import { Icon, type IconSize } from './icon';
import type { TextTone } from './text';

/**
 * Round icon-only button, 36 across. Variants:
 * - plain: no fill, for solid backgrounds (top bar, tab bar)
 * - primary: action fill, for the one thing to do in a field (✓)
 * - secondary: secondary fill with its subtle border
 * - glass: dark translucent fill, for every control on video or photos (design system sections 10 and 12).
 *   30 across with an icon of 16, the same height as the badges that sit beside it; `bar` makes it 44, for a header.
 */
export type IconButtonVariant = 'plain' | 'primary' | 'secondary' | 'glass';

const VARIANT: Record<IconButtonVariant, { box: string; tone: TextTone }> = {
  plain: { box: 'border-transparent', tone: 'text' },
  primary: { box: 'bg-action border-action-subtle', tone: 'on-action' },
  secondary: { box: 'bg-secondary border-secondary-subtle', tone: 'on-secondary' },
  glass: { box: '', tone: 'on-glass-dark' },
};

export type IconButtonProps = Omit<PressableProps, 'children' | 'disabled'> & {
  icon: LucideIcon;
  /** Required: there is no visible label. */
  label: string;
  variant?: IconButtonVariant;
  iconSize?: IconSize;
  /** 44 across, as the system's own header buttons, or where it's the one thing to tap. */
  bar?: boolean;
  filled?: boolean;
  /** Disabled (design system section 8): secondary fill, subtle icon; still takes taps for onPressDisabled. */
  disabled?: boolean;
  onPressDisabled?: () => void;
  className?: string;
  /** What the tap feels like (see `haptic`): a light tap unless given; `null` for none. */
  haptic?: HapticKind | null;
};

export function IconButton({
  icon,
  label,
  variant = 'plain',
  bar = false,
  iconSize = bar ? 24 : variant === 'glass' ? 16 : 20,
  filled,
  disabled = false,
  onPress,
  onPressDisabled,
  className,
  onPressIn,
  onPressOut,
  haptic: feel = 'tap',
  ...rest
}: IconButtonProps) {
  const press = usePressed({ onPressIn, onPressOut });
  const v = disabled
    ? { box: 'bg-secondary border-secondary-subtle', tone: 'subtle' as const }
    : VARIANT[variant];
  const glass = bar ? 'h-11 w-11' : 'h-7.5 w-7.5';
  const glyph = <Icon icon={icon} size={iconSize} tone={v.tone} filled={filled} />;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      onPress={(e) => {
        if (disabled) {
          haptic('warning');
          onPressDisabled?.();
          return;
        }
        if (feel) haptic(feel);
        onPress?.(e);
      }}
      // Visual 36 (30 on media); hit area 44, the iOS minimum.
      hitSlop={bar ? 0 : variant === 'glass' ? 7 : 4}
      className={`items-center justify-center rounded-full ${variant === 'glass' ? glass : bar ? 'h-11 w-11 border' : 'h-9 w-9 border'} ${v.box} ${className ?? ''}`}
      style={{ transform: [{ scale: press.pressed ? PRESSED_SCALE : 1 }] }}
      {...rest}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}>
      {/* Pressed: a light scrim over the fill. */}
      {press.pressed ? (
        <View pointerEvents="none" className="absolute inset-0 rounded-full bg-scrim/10" />
      ) : null}
      {variant === 'glass' ? (
        <GlassFill
          tone="dark"
          className={`${glass} rounded-full`}
          contentClassName="items-center justify-center">
          {glyph}
        </GlassFill>
      ) : (
        glyph
      )}
    </Pressable>
  );
}
