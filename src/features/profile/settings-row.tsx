import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/ui';

/**
 * One settings row: icon, label, an optional value, then a chevron or a trailing element (the
 * Appearance checkmark). 56pt tall; rows in a list are separated by `RowDivider`.
 */
export function SettingsRow({
  icon,
  label,
  value,
  trailing,
  onPress,
  role = 'button',
  checked,
}: {
  icon: LucideIcon;
  label: string;
  value?: string;
  /** Replaces the chevron. */
  trailing?: ReactNode;
  /** Leave out for a row that only shows a value (no chevron, not a button). */
  onPress?: () => void;
  role?: 'button' | 'radio';
  checked?: boolean;
}) {
  if (!onPress)
    return (
      <View
        // With a control at the end (a switch, a menu), the control carries the name instead.
        accessible={!trailing}
        accessibilityRole={trailing ? undefined : 'text'}
        accessibilityLabel={trailing ? undefined : value ? `${label}, ${value}` : label}
        className="min-h-14 flex-row items-center gap-3.5 px-5">
        <Icon icon={icon} size={20} />
        <Text className="flex-1">{label}</Text>
        {value ? <Text tone="subtle">{value}</Text> : null}
        {trailing}
      </View>
    );
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={role === 'radio' ? { checked } : undefined}
      accessibilityLabel={value ? `${label}, ${value}` : label}
      onPress={onPress}
      className="min-h-14 flex-row items-center gap-3.5 px-5">
      <Icon icon={icon} size={20} />
      <Text className="flex-1">{label}</Text>
      {value ? <Text tone="subtle">{value}</Text> : null}
      {trailing === undefined ? <Icon icon={ChevronRight} size={20} /> : trailing}
    </Pressable>
  );
}

/** Between rows: subtle, from the icon to the chevron. */
export function RowDivider() {
  return <View className="mx-5 h-px bg-background-subtle" />;
}

/** A titled group of rows (Account, Appearance, Price): its label 28 below what's above. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="pt-7">
      <Text variant="label" tone="muted" className="px-5 pb-0.5">
        {title}
      </Text>
      {children}
    </View>
  );
}
