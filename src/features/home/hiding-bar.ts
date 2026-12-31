import { useEffect } from 'react';
import {
  Easing,
  useAnimatedScrollHandler,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

/** The bar's row under the clock: a 36 button, 8 above and below, and its line. Its plate goes on up behind the clock. */
export const BAR = 53;
const SETTLE = { duration: 200, easing: Easing.out(Easing.cubic) };

const between = (x: number, low: number, high: number) => {
  'worklet';
  return Math.max(low, Math.min(high, x));
};

/**
 * How much of the bar (`full` high, with the clock) is away once the feed went from `from` to `to`: as far as the
 * finger, point for point. Past either end (`end`: how far it scrolls) is the bounce, which doesn't count.
 */
export function barAfter(hidden: number, from: number, to: number, end: number, full: number) {
  'worklet';
  const last = Math.max(0, end);
  const y = between(to, 0, last);
  // Never further than the feed itself: there would be nothing behind the bar.
  return between(hidden + y - between(from, 0, last), 0, Math.min(full, y));
}

/** Where it goes when the feed stops: to the nearer end, and always open near the top. */
export function barAtRest(hidden: number, y: number, full: number) {
  'worklet';
  return y <= full || hidden < full / 2 ? 0 : full;
}

/**
 * The bar over a feed: scrolling down takes it away, scrolling up brings it back, from anywhere. It moves with
 * the finger on the UI thread, so a hard flick looks as good as a slow drag. `open`: it stays (loading, a jump
 * to a post, VoiceOver, another tab). `seen` hears where the feed is and how much of the bar is away.
 */
export function useHidingBar(
  full: number,
  open: boolean,
  seen: (y: number, hidden: number) => void,
) {
  const hidden = useSharedValue(0);
  const y = useSharedValue(0);
  const held = useSharedValue(open);
  useEffect(() => {
    held.set(open);
    if (open) hidden.set(withTiming(0, SETTLE));
  }, [open, held, hidden]);

  const settle = (wait: number) => {
    'worklet';
    const to = held.get() ? 0 : barAtRest(hidden.get(), y.get(), full);
    if (to === hidden.get()) return;
    hidden.set(withDelay(wait, withTiming(to, SETTLE)));
    scheduleOnRN(seen, y.get(), to);
  };
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      const to = e.contentOffset.y;
      const end = e.contentSize.height - e.layoutMeasurement.height;
      hidden.set(held.get() ? 0 : barAfter(hidden.get(), y.get(), to, end, full));
      y.set(to);
      scheduleOnRN(seen, to, hidden.get());
    },
    // Let go in a flick: its first move takes over before this starts.
    onEndDrag: (e) => settle(e.velocity?.y ? 60 : 0),
    onMomentumEnd: () => settle(0),
  });
  return { hidden, y, onScroll };
}
export type Hidden = SharedValue<number>;
