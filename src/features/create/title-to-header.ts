import { useState } from 'react';
import { Animated } from 'react-native';

/** One line of the big title. */
const LINE = 42;

/**
 * The big title turning into the small one in the header, by how far you've scrolled: halfway
 * there, it's halfway. It starts when the title's last line reaches the header (`under` tall) and
 * is over once that line has gone under it. Runs without redrawing the screen.
 */
export function useTitleToHeader(under: number) {
  const [scrollY] = useState(() => new Animated.Value(0));
  /** Where its part of the page starts, and where its letters end in there. */
  const [top, setTop] = useState<number>();
  const [end, setEnd] = useState<number>();
  // Far away until both are measured.
  const to = top === undefined || end === undefined ? 10_000 : top + end - under;
  const over = (from: number, until: number, [a, b]: [number, number]) =>
    scrollY.interpolate({
      inputRange: [to - LINE * (1 - from), to - LINE * (1 - until)],
      outputRange: [a, b],
      extrapolate: 'clamp',
    });
  return {
    scrollY,
    setTop,
    setEnd,
    /** From here on it's more header than title. */
    turn: to - LINE / 2,
    big: {
      opacity: over(0, 0.8, [1, 0]),
      transform: [{ translateY: over(0, 1, [0, LINE / 4]) }, { scale: over(0, 1, [1, 0.8]) }],
      transformOrigin: 'bottom center',
    },
    bar: { opacity: over(0, 1, [0, 1]) },
    small: {
      opacity: over(0.4, 1, [0, 1]),
      transform: [{ translateY: over(0.4, 1, [8, 0]) }],
    },
  };
}
