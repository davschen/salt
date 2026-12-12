import type { LucideIcon } from 'lucide-react-native';
import { Pressable, type PressableProps } from 'react-native';

import { opticalPadding } from '../optical';
import { Icon, type IconSize } from './icon';
import { Text, type TextTone } from './text';

export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonVariant = 'primary' | 'secondary';

/** Control sizing (design system section 6): height class, side padding, label style, icon size. */
const SIZE: Record<
  ButtonSize,
  { box: string; pad: number; text: 'button-sm' | 'button'; icon: IconSize }
> = {
  sm: { box: 'h-9', pad: 14, text: 'button-sm', icon: 16 },
  md: { box: 'h-12', pad: 20, text: 'button', icon: 16 },
  lg: { box: 'h-14', pad: 24, text: 'button', icon: 20 },
};

const VARIANT: Record<ButtonVariant, { box: string; tone: TextTone }> = {
  primary: { box: 'bg-action border-action-subtle', tone: 'on-action' },
  secondary: { box: 'bg-secondary border-secondary-subtle', tone: 'on-secondary' },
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
  /** Layout classes only (margins, self alignment, width). */
  className?: string;
};

export function Button({
  label,
  size = 'md',
  variant = 'primary',
  icon,
  disabled = false,
  onPress,
  onPressDisabled,
  className,
  ...rest
}: ButtonProps) {
  const s = SIZE[size];
  const v = disabled
    ? { box: 'bg-secondary border-secondary-subtle', tone: 'subtle' as const }
    : VARIANT[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={disabled ? onPressDisabled : onPress}
      // Small buttons are 36 tall; the hit area reaches 44.
      hitSlop={size === 'sm' ? 4 : undefined}
      className={`flex-row items-center justify-center gap-1.5 rounded-full border ${s.box} ${v.box} ${className ?? ''}`}
      style={{ paddingLeft: icon ? opticalPadding(s.pad, s.icon) : s.pad, paddingRight: s.pad }}
      {...rest}>
      {icon ? <Icon icon={icon} size={s.icon} tone={v.tone} /> : null}
      <Text variant={s.text} tone={v.tone}>
        {label}
      </Text>
    </Pressable>
  );
}
