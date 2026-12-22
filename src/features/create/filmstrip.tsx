import { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { logEvent } from '@/data';
import { SampleMedia, Text } from '@/ui';

import type { Chapter } from '@/lib/chapters';

import type { Frame } from './use-frames';

/** Filmstrip pixels per second of video. */
const PPS = 8;
/** Width of one frame in the strip (a 9:16 frame at the strip's 48pt height). */
export const FRAME_WIDTH = 27;
/** Seconds between frames, so they sit edge to edge. */
export const FRAME_STEP = FRAME_WIDTH / PPS;
/** The gap between chapters on the strip. */
const GAP = 4;

/**
 * The video as a strip of frames that slides along a track under a fixed playhead, cut into
 * rounded chapter pieces:
 * drag to scrub, tap a chapter to select it. The chapter under the playhead has its name in
 * full-strength text.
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

  const total = chapters.length ? chapters[chapters.length - 1].end : 0;
  // Sample clips have no frames: a run of stand-in pictures, each a little different, fills in.
  const stills = frames.length
    ? frames.map((f) => ({ time: f.time, image: f.image as Frame['image'] | null }))
    : hue === undefined
      ? []
      : Array.from({ length: Math.ceil(total / FRAME_STEP) }, (_, i) => ({
          time: i * FRAME_STEP,
          image: null,
        }));

  return (
    <GestureDetector gesture={pan}>
      <View className="h-18 overflow-hidden">
        {/* The track: a rail the whole width of the screen that the strip slides along. */}
        <View
          pointerEvents="none"
          className="absolute inset-x-0 bottom-0 h-12 border-y border-secondary-subtle bg-secondary/40"
        />
        <View
          className="absolute top-0 bottom-0"
          style={{ left: 0, transform: [{ translateX: width / 2 - time * PPS }] }}>
          {/* Each chapter is its own rounded piece of the strip, a small gap between them; its
              name above; outlined, the full height of the piece, when selected. */}
          {chapters.map((c, k) => {
            const left = c.start * PPS + (k ? GAP / 2 : 0);
            const w = Math.max(
              8,
              (c.end - c.start) * PPS - (k ? GAP / 2 : 0) - (k < chapters.length - 1 ? GAP / 2 : 0),
            );
            const on = k === current;
            return (
              <View key={c.key} className="absolute top-0 bottom-0" style={{ left, width: w }}>
                <Text
                  variant="badge"
                  tone={on ? 'text' : 'subtle'}
                  numberOfLines={1}
                  className="absolute inset-x-0 top-0 pl-1.5">
                  {c.name}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={c.name}
                  accessibilityState={{ selected: selected === k }}
                  onPress={() => {
                    if (dragged) setDragged(false);
                    else onSelect(k);
                  }}
                  // Pinned to the bottom like the track and playhead, so all three share their edges.
                  className="absolute inset-x-0 bottom-0 h-12 overflow-hidden rounded-sm bg-secondary">
                  {stills
                    .filter((f) => f.time + FRAME_STEP > c.start && f.time < c.end)
                    .map((f) => (
                      <View
                        key={f.time}
                        className="absolute top-0 bottom-0 overflow-hidden"
                        style={{
                          left: (f.time - c.start) * PPS - (k ? GAP / 2 : 0),
                          width: FRAME_WIDTH,
                        }}>
                        {f.image ? (
                          <Image
                            source={f.image}
                            contentFit="cover"
                            accessible={false}
                            style={{ flex: 1 }}
                            onError={(e) => logEvent('error', 'frames', `image: ${e.error}`)}
                          />
                        ) : (
                          <SampleMedia
                            hue={(hue ?? 0) + ((Math.round(f.time / FRAME_STEP) * 37) % 90) - 45}
                          />
                        )}
                      </View>
                    ))}
                  {selected === k ? (
                    <View
                      pointerEvents="none"
                      className="absolute inset-0 rounded-sm border-2 border-action"
                    />
                  ) : null}
                </Pressable>
              </View>
            );
          })}
        </View>
        <View
          pointerEvents="none"
          className="absolute bottom-0 h-12 w-0.5 rounded-full bg-text"
          style={{ left: width / 2 - 1 }}
        />
      </View>
    </GestureDetector>
  );
}
