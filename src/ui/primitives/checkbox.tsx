import { Check } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { haptic } from '../haptics';

import { Icon } from './icon';
import { Text } from './text';

/** Checkbox with a label: 20px box, action fill and check when on (design system registry). */
export function Checkbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => {
        haptic('select');
        onChange(!checked);
      }}
      className="h-9 flex-row items-center gap-2">
      <View
        className={`h-5 w-5 items-center justify-center rounded-[6px] border ${
          checked ? 'border-action-subtle bg-action' : 'border-secondary-strong'
        }`}>
        {checked ? <Icon icon={Check} size={16} tone="on-action" /> : null}
      </View>
      <Text variant="label">{label}</Text>
    </Pressable>
  );
}
