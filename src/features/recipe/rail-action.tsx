import type { LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/ui';

/** A side-rail action on video: a bare 28 glyph in a 44 target over its count; on (liked, saved) the glyph fills. */
export function RailAction({
  icon,
  label,
  count,
  on = false,
  onPress,
  onLongPress,
}: {
  icon: LucideIcon;
  label: string;
  /** Shown under the glyph; leave out for actions without one (Share). */
  count?: number;
  on?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      onLongPress={onLongPress}
      className="items-center gap-1">
      {/* Bare glyph on video, 44 across, with a shadow that follows the shape. */}
      <View className="h-11 w-11 items-center justify-center">
        <Icon icon={icon} size={28} filled={on} shadow />
      </View>
      {count === undefined ? null : (
        <Text variant="caption" className="font-label">
          {count}
        </Text>
      )}
    </Pressable>
  );
}
