import { Pressable, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { Text } from '@/ui';

import type { Chapter } from '@/lib/chapters';

/** Filmstrip pixels per second of video. */
const PPS = 8;
const GAP = 4;

/**
 * The video's chapters as a strip that slides under a fixed playhead: drag to scrub, tap a
 * chapter to select it. The chapter under the playhead is highlighted.
 */
export function Filmstrip({
  chapters,
  time,
  current,
  selected,
  onScrubStart,
  onScrub,
  onSelect,
}: {
  chapters: Chapter[];
  time: number;
  current: number;
  selected: number | null;
  onScrubStart: () => void;
  /** Seconds to move the playhead by (negative is back). */
  onScrub: (delta: number) => void;
  onSelect: (index: number) => void;
}) {
  const { width } = useWindowDimensions();
  const pan = Gesture.Pan()
    .runOnJS(true)
    .minDistance(4)
    .onBegin(onScrubStart)
    .onChange((e) => onScrub(-e.changeX / PPS));

  return (
    <GestureDetector gesture={pan}>
      <View className="h-18 overflow-hidden">
        <View
          className="absolute top-0 bottom-0"
          style={{ left: 0, transform: [{ translateX: width / 2 - time * PPS }] }}>
          {chapters.map((c, k) => {
            const left = c.start * PPS + (k ? GAP / 2 : 0);
            const w = Math.max(
              8,
              (c.end - c.start) * PPS - (k ? GAP / 2 : 0) - (k < chapters.length - 1 ? GAP / 2 : 0),
            );
            const on = k === current;
            return (
              <View key={c.key} className="absolute top-0" style={{ left, width: w }}>
                <Text
                  variant="badge"
                  tone={on ? 'text' : 'subtle'}
                  numberOfLines={1}
                  className="mb-1">
                  {c.name}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={c.name}
                  onPress={() => onSelect(k)}
                  className={`h-12 rounded-sm border ${on ? 'bg-secondary-strong' : 'bg-secondary'} ${
                    selected === k ? 'border-action' : 'border-transparent'
                  }`}
                />
              </View>
            );
          })}
        </View>
        <View
          pointerEvents="none"
          className="absolute top-3 bottom-0 w-0.5 rounded-full bg-text"
          style={{ left: width / 2 - 1 }}
        />
      </View>
    </GestureDetector>
  );
}
