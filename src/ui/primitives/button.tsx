import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Pressable, View, type PressableProps } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { haptic, type HapticKind } from '../haptics';
import { opticalPadding } from '../optical';
import { PRESSED_SCALE, usePressed } from '../press';
import { Icon, TONE_VAR, type IconSize } from './icon';
import { Text, type TextTone } from './text';

/** `bar`: in a native header, as tall as the system's own round buttons (44). */
export type ButtonSize = 'sm' | 'bar' | 'md' | 'lg';
/**
 * `danger`: a secondary pill with the label in danger, for destructive actions. `tertiary`: only its words, for the way
 * past a question (Skip, Not now). Under a main button it's `md`, and 4 below: it has no edge of its own.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger';

/** Control sizing (design system section 6): height class, side padding, label style, icon size. */
const SIZE: Record<
  ButtonSize,
  { box: string; pad: number; text: 'button-sm' | 'button'; icon: IconSize }
> = {
  sm: { box: 'h-9', pad: 14, text: 'button-sm', icon: 16 },
  bar: { box: 'h-11', pad: 18, text: 'button', icon: 16 },
  md: { box: 'h-12', pad: 20, text: 'button', icon: 16 },
  lg: { box: 'h-14', pad: 24, text: 'button', icon: 20 },
};

const VARIANT: Record<ButtonVariant, { box: string; tone: TextTone }> = {
  primary: { box: 'bg-action border-action-subtle', tone: 'on-action' },
  secondary: { box: 'bg-secondary border-secondary-subtle', tone: 'on-secondary' },
  tertiary: { box: 'border-transparent', tone: 'text' },
  danger: { box: 'bg-secondary border-secondary-subtle', tone: 'danger' },
};

export type ButtonProps = Omit<PressableProps, 'children' | 'disabled'> & {
  label: string;
  size?: ButtonSize;
  variant?: ButtonVariant;
  icon?: LucideIcon;
  /**
   * Disabled (design system section 8): same shape, secondary fill, subtle label, never lower
   * opacity. It still takes taps: onPressDisabled should say in one line what's missing.
   */
  disabled?: boolean;
  onPressDisabled?: () => void;
  /**
   * Waiting on the server: same shape, fill and width; a spinner in the label's color replaces the
   * label, taps are ignored, and screen readers hear "busy".
   */
  loading?: boolean;
  /** Only to match a system control beside it; otherwise `size` says. */
  height?: number;
  /** Layout classes only (margins, self alignment, width). */
  className?: string;
  /** What the tap feels like (see `haptic`); by variant unless given: primary commit, secondary
   * tap, danger warning. `null` for none. A disabled tap always warns. */
  haptic?: HapticKind | null;
};

const HAPTIC: Record<ButtonVariant, HapticKind> = {
  primary: 'commit',
  secondary: 'tap',
  tertiary: 'tap',
  danger: 'warning',
};

export function Button({
  label,
  size = 'md',
  height,
  variant = 'primary',
  icon,
  disabled = false,
  onPress,
  onPressDisabled,
  loading = false,
  className,
  onPressIn,
  onPressOut,
  haptic: feel,
  ...rest
}: ButtonProps) {
  const press = usePressed({ onPressIn, onPressOut });
  const s = SIZE[size];
  const plain = variant === 'tertiary';
  const box = disabled && !plain ? VARIANT.secondary.box : VARIANT[variant].box;
  const tone = disabled ? 'subtle' : plain && press.pressed ? 'muted' : VARIANT[variant].tone;
  const spinner = useCSSVariable(TONE_VAR[tone]) as string | undefined;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy: loading }}
      onPress={
        loading
          ? undefined
          : (e) => {
              if (disabled) {
                haptic('warning');
                onPressDisabled?.();
                return;
              }
              const kind = feel === undefined ? HAPTIC[variant] : feel;
              if (kind) haptic(kind);
              onPress?.(e);
            }
      }
      // Small buttons are 36 tall; the hit area reaches 44.
      hitSlop={size === 'sm' ? 4 : undefined}
      className={`flex-row items-center justify-center gap-1.5 rounded-full border ${s.box} ${box} ${className ?? ''}`}
      style={{
        paddingLeft: icon ? opticalPadding(s.pad, s.icon) : s.pad,
        paddingRight: s.pad,
        transform: [{ scale: press.pressed ? PRESSED_SCALE : 1 }],
        ...(height !== undefined && { height }),
      }}
      {...rest}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}>
      {/* Pressed: a light scrim over the fill, where there is one. */}
      {press.pressed && !plain ? (
        <View pointerEvents="none" className="absolute inset-0 rounded-full bg-scrim/10" />
      ) : null}
      {/* The label stays laid out (hidden) while loading, so the button keeps its width. */}
      <View
        className={`flex-row items-center gap-1.5 ${loading ? 'opacity-0' : ''}`}
        importantForAccessibility={loading ? 'no-hide-descendants' : 'auto'}>
        {icon ? <Icon icon={icon} size={s.icon} tone={tone} /> : null}
        <Text variant={s.text} tone={tone}>
          {label}
        </Text>
      </View>
      {loading ? (
        <View className="absolute inset-0 items-center justify-center">
          <ActivityIndicator color={spinner} />
        </View>
      ) : null}
    </Pressable>
  );
}
