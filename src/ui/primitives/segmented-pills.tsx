import { Pressable, View } from 'react-native';

import { haptic } from '../haptics';
import { Text } from './text';
import type { SegmentedProps } from './segmented-types';

export type { SegmentedProps } from './segmented-types';

/**
 * A segmented control (design system registry): a pill track with the chosen option raised.
 * Used on every platform (the owner prefers it to iOS's own); only `look="menu"` on iOS swaps in
 * the system's pop-up button (`segmented.ios.tsx`).
 */
export function SegmentedPills<T extends string>({
  options,
  value,
  onChange,
  label,
  look = 'segmented',
}: SegmentedProps<T>) {
  // In a list row (`menu`), the options size to their words instead of sharing the width.
  const fit = look === 'menu';
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      // Light: a white (surface) track with the chosen option a step darker (secondary). Dark: a
      // secondary track with the chosen option a step darker (background).
      className="flex-row gap-1 rounded-full border border-surface-subtle bg-surface p-1 dark:border-secondary-subtle dark:bg-secondary">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={o.label}
            onPress={() => {
              if (on) return;
              haptic('select');
              onChange(o.value);
            }}
            className={`h-10 items-center justify-center rounded-full ${fit ? 'px-4' : 'flex-1'} ${
              on ? 'bg-secondary dark:bg-background' : ''
            }`}>
            <Text variant={on ? 'body-strong' : 'body'} tone={on ? 'text' : 'muted'}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
