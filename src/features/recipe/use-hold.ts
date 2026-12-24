import { useEffect, useEffectEvent, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useNowPlaying } from '@/lib/now-playing';
import type { ClipPlayback } from '@/lib/use-clip';
import { haptic } from '@/ui';

/** How long a finger rests on the video before it's a hold, in ms. Before that it's a tap or a swipe. */
export const HOLD = 200;

/**
 * Holding the video, as on Instagram: everything but the video fades away; in the middle it
 * freezes, and at either side it plays twice as fast. Letting go puts everything back as it was.
 */
export function useHold(clip: ClipPlayback, enabled: boolean) {
  const { width } = useWindowDimensions();
  /** What it was doing when you took hold of it, and where that was. */
  const [held, setHeld] = useState<{ side: boolean; was: boolean } | null>(null);
  const holding = held !== null;

  const start = (x: number) => {
    const atSide = x < width / 5 || x > (width * 4) / 5;
    haptic('tap');
    setHeld({ side: atSide, was: !clip.paused && !clip.ended });
    if (atSide) clip.play();
    else clip.freeze(true);
  };
  const stop = () => {
    if (!held) return;
    setHeld(null);
    if (!held.side) clip.freeze(false);
    else if (!held.was) clip.pause();
  };
  // It reached the paywall meanwhile: that's the end of it, and it stays stopped.
  if (held && !enabled) setHeld(null);
  const side = held?.side ?? false;
  const speed = useEffectEvent(clip.hurry);
  useEffect(() => {
    if (!side) return;
    speed(true);
    return () => speed(false);
  }, [side]);

  // No other swipe takes over meanwhile, and the way back fades with the rest.
  useEffect(() => {
    if (!holding) return;
    useNowPlaying.setState({ scrubbing: true, holding: true });
    return () => useNowPlaying.setState({ scrubbing: false, holding: false });
  }, [holding]);

  const clear = useSharedValue(0);
  useEffect(() => {
    clear.set(withTiming(holding ? 1 : 0, { duration: 180 }));
  }, [clear, holding]);
  const rest = useAnimatedStyle(() => ({ opacity: 1 - clear.get() }));

  /** A new one for each part of the screen that can be held. */
  const gesture = () =>
    Gesture.Pan()
      .runOnJS(true)
      .enabled(enabled)
      .activateAfterLongPress(HOLD)
      .onStart(({ absoluteX }) => start(absoluteX))
      .onFinalize(stop);

  return { gesture, rest, holding, fast: side };
}
