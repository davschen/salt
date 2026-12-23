import { Switch } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { haptic } from '../haptics';

/**
 * An on/off switch (design system registry): the platform's own switch, on in the `action` fill.
 * Put it in a list row as the row's trailing part; the row's label names it.
 */
export function Toggle({
  value,
  onChange,
  label,
}: {
  value: boolean;
  onChange: (on: boolean) => void;
  /** For screen readers, the setting's name. */
  label: string;
}) {
  const on = useCSSVariable('--color-action') as string | undefined;
  const off = useCSSVariable('--color-secondary-strong') as string | undefined;
  // The knob in the action fill's text colour when on, so it shows on a light (dark mode) track.
  const knob = useCSSVariable('--color-on-action') as string | undefined;
  return (
    <Switch
      // React Native puts it at the top of its row by itself.
      style={{ alignSelf: 'center' }}
      accessibilityLabel={label}
      value={value}
      onValueChange={(v) => {
        haptic('select');
        onChange(v);
      }}
      trackColor={{ true: on, false: off }}
      thumbColor={value ? knob : undefined}
      ios_backgroundColor={off}
    />
  );
}
