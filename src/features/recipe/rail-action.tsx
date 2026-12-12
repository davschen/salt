import type { LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/ui';

/** A side-rail action on video: a 44px circle over its count; on (liked, saved) it fills with the action color. */
export function RailAction({
  icon,
  label,
  count,
  on = false,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  count: number;
  on?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      className="items-center gap-1">
      <View
        className={`h-11 w-11 items-center justify-center rounded-full border shadow-on-media ${
          on ? 'border-action-subtle bg-action' : 'border-secondary-subtle bg-secondary'
        }`}>
        <Icon icon={icon} size={28} tone={on ? 'on-action' : 'on-secondary'} filled={on} />
      </View>
      <Text variant="caption" className="font-label">
        {count}
      </Text>
    </Pressable>
  );
}
