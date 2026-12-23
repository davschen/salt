import { Image } from 'expo-image';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { timecode } from '@/lib/chapters';
import { haptic, SampleMedia, Text } from '@/ui';

import { usePictures } from './use-pictures';

/** A picture's width on the strip, about. */
const PICTURE = 44;
/** What a swipe up or down moves the bar by with VoiceOver, in seconds. */
const NUDGE = 0.5;

/**
 * A stretch of the video as a strip of pictures with one bar on it, to drag to where a step starts.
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
      <View className="mx-5 h-20">
        <View className="h-6 flex-row justify-between">
          {names.map((name) => (
            <Text key={name} variant="badge" tone="subtle">
              {name}
            </Text>
          ))}
        </View>
        <View className="h-13 flex-row overflow-hidden rounded-sm bg-secondary">
          {times.map((t) => {
            const uri = pictureAt(t);
            return uri ? (
              <Image
                key={t}
                source={{ uri }}
                contentFit="cover"
                accessible={false}
                style={{ flex: 1 }}
              />
            ) : (
              <View key={t} className="flex-1">
                {hue === undefined ? null : <SampleMedia hue={hue + ((t * 37) % 90) - 45} />}
              </View>
            );
          })}
        </View>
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
          className="absolute top-4.5 h-16 w-4.5 items-center justify-center rounded-full border border-background bg-text"
          style={{ left: x - 9 }}>
          <View className="h-4.5 w-1.5 border-x-2 border-background-strong" />
        </View>
      </View>
    </GestureDetector>
  );
}
