import { Pressable, View } from 'react-native';

import { haptic } from '../haptics';
import { Text } from './text';
import type { SegmentedProps } from './segmented-types';

export type { SegmentedProps } from './segmented-types';

/**
 * A segmented control (design system registry): a pill track with the chosen option raised.
 * iOS draws the system's own (`.ios.tsx`); this one is for Android and the web.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: SegmentedProps<T>) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className="flex-row gap-0.5 rounded-full border border-secondary-subtle bg-secondary p-0.5">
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
            className={`h-8 flex-1 items-center justify-center rounded-full ${on ? 'bg-surface' : ''}`}>
            <Text variant="label" tone={on ? 'text' : 'muted'}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
