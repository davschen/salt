import { Host, Picker, Text } from '@expo/ui/swift-ui';
import { accessibilityLabel, pickerStyle, tag, tint } from '@expo/ui/swift-ui/modifiers';
import { useCSSVariable } from 'uniwind';

import { haptic } from '../haptics';
import type { SegmentedProps } from './segmented-types';
import { SegmentedPills } from './segmented-pills';

export type { SegmentedProps } from './segmented-types';

/** iOS: our pill tabs; with `look="menu"`, the system's pop-up menu button. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  look = 'segmented',
}: SegmentedProps<T>) {
  const menu = look === 'menu';
  const text = useCSSVariable('--color-text-muted') as string;
  // Tabs are ours everywhere; only a setting's pop-up menu is the system's.
  if (!menu)
    return <SegmentedPills options={options} value={value} onChange={onChange} label={label} />;
  return (
    <Host
      ignoreSafeArea="all"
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
