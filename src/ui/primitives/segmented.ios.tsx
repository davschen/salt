import { Host, Picker, Text } from '@expo/ui/swift-ui';
import { accessibilityLabel, pickerStyle, tag, tint } from '@expo/ui/swift-ui/modifiers';
import { useCSSVariable } from 'uniwind';

import { haptic } from '../haptics';
import type { SegmentedProps } from './segmented-types';

export type { SegmentedProps } from './segmented-types';

/** iOS: the system's segmented control, full width; or its pop-up menu button (`look="menu"`). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  look = 'segmented',
}: SegmentedProps<T>) {
  const menu = look === 'menu';
  const text = useCSSVariable('--color-text-muted') as string;
  return (
    <Host
      matchContents={menu ? true : { vertical: true }}
      style={menu ? undefined : { alignSelf: 'stretch' }}>
      <Picker
        selection={value}
        onSelectionChange={(v) => {
          haptic('select');
          onChange(v as T);
        }}
        modifiers={[
          pickerStyle(look),
          // The menu's value in our muted text colour, not the system blue.
          ...(menu ? [tint(text)] : []),
          accessibilityLabel(label),
        ]}>
        {options.map((o) => (
          <Text key={o.value} modifiers={[tag(o.value)]}>
            {o.label}
          </Text>
        ))}
      </Picker>
    </Host>
  );
}
