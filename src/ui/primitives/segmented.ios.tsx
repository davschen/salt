import { Host, Picker, Text } from '@expo/ui/swift-ui';
import { accessibilityLabel, pickerStyle, tag } from '@expo/ui/swift-ui/modifiers';

import { haptic } from '../haptics';
import type { SegmentedProps } from './segmented-types';

export type { SegmentedProps } from './segmented-types';

/** iOS: the system's segmented control, full width. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: SegmentedProps<T>) {
  return (
    <Host matchContents={{ vertical: true }} style={{ alignSelf: 'stretch' }}>
      <Picker
        selection={value}
        onSelectionChange={(v) => {
          haptic('select');
          onChange(v as T);
        }}
        modifiers={[pickerStyle('segmented'), accessibilityLabel(label)]}>
        {options.map((o) => (
          <Text key={o.value} modifiers={[tag(o.value)]}>
            {o.label}
          </Text>
        ))}
      </Picker>
    </Host>
  );
}
