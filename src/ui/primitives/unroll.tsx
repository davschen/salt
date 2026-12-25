import { ChevronDown } from 'lucide-react-native';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useReducedMotion } from '../reduced-motion';
import { Icon } from './icon';

/** Open, and closed a bit quicker (ms). */
const [OPENS, CLOSES] = [300, 220];
const timing = (open: boolean) => ({
  duration: open ? OPENS : CLOSES,
  easing: Easing.out(Easing.cubic),
});

/** For a list that opens in place: give it to the `Unroll` and to its row's `UnrollChevron`. */
export function useUnroll(open: boolean) {
  const still = useReducedMotion();
  // Closed, it isn't there at all; on its way out it still is.
  const [there, setThere] = useState(open);
  if (open && !there) setThere(true);
  const part = useSharedValue(open ? 1 : 0);
  const full = useSharedValue(0);
  /** Laid out since it was put in: before that nobody knows how far to open, and drawing it takes a while. */
  const laid = useRef(open);
  const wanted = useRef(open);

  const move = (to: 0 | 1) => {
    const gone = () => {
      laid.current = false;
      setThere(false);
    };
    part.set(
      withTiming(to, timing(to === 1), (done) => {
        if (done && to === 0) scheduleOnRN(gone);
      }),
    );
  };
  const turn = useEffectEvent(move);
  useEffect(() => {
    wanted.current = open;
    if (!open) turn(0);
    else if (laid.current) turn(1);
  }, [open]);
  const onLayout = (e: LayoutChangeEvent) => {
    full.set(e.nativeEvent.layout.height);
    if (laid.current) return;
    laid.current = true;
    // Once it has been drawn too, or the first frames are lost to that.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (wanted.current) move(1);
      }),
    );
  };
  return { open, there, still, part, full, onLayout };
}
type Unrolling = ReturnType<typeof useUnroll>;

/**
 * What opens in place under its row: it unrolls from under it as it fades in, and what's below slides along.
 * Closing is the same backwards, and changed halfway it turns round. Reduce Motion: it only fades.
 * Room above it goes inside: a gap would come at once.
 */
export function Unroll({ by, children }: { by: Unrolling; children: ReactNode }) {
  const { open, there, still, part, full, onLayout } = by;
  const style = useAnimatedStyle(() => {
    const p = part.get();
    // All the way open it's as tall as what's in it, whatever that becomes.
    const free = still || p === 1;
    return {
      ...{ opacity: p, height: free ? 'auto' : p * full.get() },
      overflow: free ? 'visible' : 'hidden',
    };
  });
  if (!there) return null;
  return (
    <Animated.View style={style} pointerEvents={open ? 'auto' : 'none'} aria-hidden={!open}>
      <View onLayout={onLayout}>{children}</View>
    </Animated.View>
  );
}

/** At the end of the row that opens it: down, and turned over once it's open, together with the list. */
export function UnrollChevron({ by: { open, still, part } }: { by: Unrolling }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${(still ? Number(open) : part.get()) * 180}deg` }],
  }));
  return (
    <Animated.View style={style}>
      <Icon icon={ChevronDown} size={20} tone="muted" />
    </Animated.View>
  );
}
