import { ChevronDown } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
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

/**
 * What opens in place under its row: it unrolls from under it as it fades in, and what's below slides along.
 * Closing is the same backwards, and changed halfway it turns round. Reduce Motion: it only fades.
 * Room above it goes inside: a gap would come at once.
 */
export function Unroll({ open, children }: { open: boolean; children: ReactNode }) {
  const still = useReducedMotion();
  // Closed, it isn't there at all; on its way out it still is.
  const [there, setThere] = useState(open);
  if (open && !there) setThere(true);
  const part = useSharedValue(open ? 1 : 0);
  const full = useSharedValue(0);
  useEffect(() => {
    part.set(
      withTiming(open ? 1 : 0, timing(open), (done) => {
        if (done && !open) scheduleOnRN(setThere, false);
      }),
    );
  }, [open, part]);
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
      <View onLayout={(e) => full.set(e.nativeEvent.layout.height)}>{children}</View>
    </Animated.View>
  );
}

/** At the end of the row that opens it: down, and turned over once it's open. */
export function UnrollChevron({ open }: { open: boolean }) {
  const still = useReducedMotion();
  const part = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    part.set(still ? Number(open) : withTiming(Number(open), timing(open)));
  }, [open, still, part]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${part.get() * 180}deg` }] }));
  return (
    <Animated.View style={style}>
      <Icon icon={ChevronDown} size={20} tone="muted" />
    </Animated.View>
  );
}
