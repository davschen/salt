import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { haptic, Icon, Text, type HapticKind, type TextTone } from '@/ui';

/** A side-rail action on video: a bare 28 glyph in a 44 target over its count; on (liked, on your calendar) the glyph fills. */
export function RailAction({
  icon,
  label,
  count,
  on = false,
  onPress,
  onLongPress,
  onTone,
  tone = 'text',
  overlay,
  haptic: feel = 'tap',
}: {
  icon: LucideIcon;
  label: string;
  /** Shown under the glyph; leave out for actions without one (Share). */
  count?: number;
  on?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  /** The glyph's colour when on (the liked heart is `like` red). */
  onTone?: TextTone;
  /** The glyph's colour when off: `subtle` for an action you can't take yet (a tap says why). */
  tone?: TextTone;
  /** Drawn over the glyph (the like's burst of hearts). */
  overlay?: ReactNode;
  /** What the tap feels like: a light tap unless given; `null` for none (see `haptic`). */
  haptic?: HapticKind | null;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={() => {
        if (feel) haptic(feel);
        onPress();
      }}
      onLongPress={onLongPress}
      className="items-center">
      {/* Bare glyph on video, 44 across, with a shadow that follows the shape. */}
      <View className="h-11 w-11 items-center justify-center">
        <Icon icon={icon} size={28} filled={on} tone={on && onTone ? onTone : tone} shadow />
        {overlay}
      </View>
      {count === undefined ? null : (
        // Tucked up into the target's padding: half the gap it had (19 to about 9 to the glyph).
        <Text variant="caption" className="font-label" style={{ marginTop: -6 }}>
          {count}
        </Text>
      )}
    </Pressable>
  );
}
