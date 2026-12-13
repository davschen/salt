import { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { SampleMedia, Text } from '@/ui';

import type { Chapter } from '@/lib/chapters';

import type { Frame } from './use-frames';

/** Filmstrip pixels per second of video. */
const PPS = 8;
/** Width of one frame in the strip (a 9:16 frame at the strip's 48pt height). */
export const FRAME_WIDTH = 27;
/** Seconds between frames, so they sit edge to edge. */
export const FRAME_STEP = FRAME_WIDTH / PPS;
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
  frames = [],
  hue,
}: {
  chapters: Chapter[];
  /** Video frames along the strip (real videos). */
  frames?: Frame[];
  /** Sample clips have no frames: their stand-in picture fills each chapter. */
  hue?: number;
  time: number;
  current: number;
  selected: number | null;
  onScrubStart: () => void;
  /** Seconds to move the playhead by (negative is back). */
  onScrub: (delta: number) => void;
  onSelect: (index: number) => void;
}) {
  const { width } = useWindowDimensions();
  // A drag that ends on a chapter must not count as a tap on it (that jumped to its start).
  const [dragged, setDragged] = useState(false);
  const pan = Gesture.Pan()
    .runOnJS(true)
    .minDistance(4)
    .onBegin(() => {
      setDragged(false);
      onScrubStart();
    })
    .onChange((e) => {
      if (!dragged) setDragged(true);
      onScrub(-e.changeX / PPS);
    });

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
                  onPress={() => {
                    if (dragged) setDragged(false);
                    else onSelect(k);
                  }}
                  className={`h-12 overflow-hidden rounded-sm border ${on ? 'bg-secondary-strong' : 'bg-secondary'} ${
                    selected === k ? 'border-action' : 'border-transparent'
                  }`}>
                  {frames.length ? (
                    frames
                      .filter((f) => f.time + FRAME_STEP > c.start && f.time < c.end)
                      .map((f) => (
                        <Image
                          key={f.time}
                          source={f.image}
                          contentFit="cover"
                          accessible={false}
                          style={{
                            position: 'absolute',
                            top: 0,
                            bottom: 0,
                            width: FRAME_WIDTH,
                            left: (f.time - c.start) * PPS - (k ? GAP / 2 : 0),
                          }}
                        />
                      ))
                  ) : hue !== undefined ? (
                    <SampleMedia hue={hue} />
                  ) : null}
                </Pressable>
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
