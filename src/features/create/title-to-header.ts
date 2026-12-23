import { useState } from 'react';
import { interpolate, useAnimatedStyle } from 'react-native-reanimated';

import { grown, scrollY } from '@/lib/preview';

/** One line of the big title. */
const LINE = 42;

/**
 * The big title turning into the small one in the header, by how far you've scrolled: halfway
 * there, it's halfway. It starts when the title's last line reaches the header (`under` tall) and
 * is over once that line has gone under it. Runs without redrawing the screen.
 */
export function useTitleToHeader(under: number) {
  /** Where its part of the page starts, and where its letters end in there. */
  const [top, setTop] = useState<number>();
  const [end, setEnd] = useState<number>();
  // Far away until both are measured.
  const to = top === undefined || end === undefined ? 10_000 : top + end - under;
  /** How far along it is, 0 to 1. */
  const along = (y: number) => {
    'worklet';
    return interpolate(y, [to - LINE, to], [0, 1], 'clamp');
  };
  const big = useAnimatedStyle(() => {
    const t = along(scrollY.get());
    return {
      opacity: interpolate(t, [0, 0.8], [1, 0], 'clamp'),
      transform: [{ translateY: (t * LINE) / 4 }, { scale: 1 - 0.2 * t }],
      transformOrigin: 'bottom center',
    };
  });
  // Neither shows over the preview.
  const bar = useAnimatedStyle(() => ({ opacity: along(scrollY.get()) * (1 - grown.get()) }));
  const small = useAnimatedStyle(() => {
    const t = interpolate(along(scrollY.get()), [0.4, 1], [0, 1], 'clamp');
    return { opacity: t * (1 - grown.get()), transform: [{ translateY: 8 * (1 - t) }] };
  });
  /** From `turn` on it's more header than title. */
  return { setTop, setEnd, turn: to - LINE / 2, big, bar, small };
}
