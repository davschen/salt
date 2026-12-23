import { Image } from 'expo-image';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { timecode } from '@/lib/chapters';
import { haptic, SampleMedia, Text } from '@/ui';

import { usePictures } from './use-pictures';

/** A picture's width on the strip, about. */
const PICTURE = 44;
/** Between the bar's middle and the pieces either side of it. */
const GAP = 6;
/** What a swipe up or down moves the bar by with VoiceOver, in seconds. */
const NUDGE = 0.5;

/**
 * A stretch of the video as two pieces with a bar between them, to drag to where a step starts.
 * The bar goes no further than the ends.
 */
export function CutStrip({
  from,
  to,
  at,
  least,
  most,
  names,
  hue,
  onGrab,
  onMove,
  onDrop,
}: {
  /** The stretch, in seconds. */
  from: number;
  to: number;
  /** Where the bar is, and how far it can go. */
  at: number;
  least: number;
  most: number;
  /** What's left of the bar, and what's right of it. */
  names: [string, string];
  /** Sample clips have no pictures: their stand-in shows. */
  hue?: number;
  onGrab: () => void;
  onMove: (time: number) => void;
  onDrop: () => void;
}) {
  const { width: screen } = useWindowDimensions();
  const width = screen - 40;
  const count = Math.ceil(width / PICTURE);
  const times = Array.from({ length: count }, (_, i) => from + ((i + 0.5) / count) * (to - from));
  const pictureAt = usePictures(times);
  /** Where the bar was when it was picked up. */
  const [held, setHeld] = useState<number | null>(null);
  const x = ((at - from) / (to - from)) * width;
  const move = (t: number) => onMove(Math.max(least, Math.min(most, t)));

  // Anywhere on the strip takes the bar along; it's a small thing to hit.
  const pan = Gesture.Pan()
    .runOnJS(true)
    .minDistance(2)
    .onStart(() => {
      haptic('select');
      setHeld(at);
      onGrab();
    })
    .onUpdate((e) => {
      if (held !== null) move(held + (e.translationX / width) * (to - from));
    })
    .onFinalize(() => {
      if (held !== null) onDrop();
      setHeld(null);
    });

  return (
    <GestureDetector gesture={pan}>
      <View className="mx-5 h-18">
        {[
          { name: names[0], left: 0, right: x - GAP },
          { name: names[1], left: x + GAP, right: width },
        ].map((piece, k) => (
          <View
            key={k}
            className="absolute top-0 bottom-0"
            style={{ left: piece.left, width: Math.max(0, piece.right - piece.left) }}>
            <Text variant="badge" tone="subtle" numberOfLines={1} className="h-5">
              {piece.name}
            </Text>
            <View className="flex-1 overflow-hidden rounded-sm bg-secondary">
              {times.map((t, i) => {
                const [left, wide] = [(i * width) / count, width / count];
                // The pictures stay where they are; the pieces show their part of them.
                if (left > piece.right || left + wide < piece.left) return null;
                const uri = pictureAt(t);
                return (
                  <View
                    key={t}
                    className="absolute top-0 bottom-0"
                    style={{ left: left - piece.left, width: wide }}>
                    {uri ? (
                      <Image
                        source={{ uri }}
                        contentFit="cover"
                        accessible={false}
                        style={{ flex: 1 }}
                      />
                    ) : hue === undefined ? null : (
                      <SampleMedia hue={hue + ((t * 37) % 90) - 45} />
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        ))}
        <View
          pointerEvents="none"
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`Where ${names[1]} starts`}
          accessibilityValue={{ text: timecode(at) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => {
            move(at + (e.nativeEvent.actionName === 'increment' ? NUDGE : -NUDGE));
            onDrop();
          }}
          className="absolute top-5 bottom-0 w-11 items-center justify-center"
          style={{ left: x - 22 }}>
          <View className={`w-1.5 rounded-full bg-text ${held === null ? 'h-8' : 'h-full'}`} />
        </View>
      </View>
    </GestureDetector>
  );
}
