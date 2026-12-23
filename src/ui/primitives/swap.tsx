import { useEffect, useState, type ReactNode } from 'react';
import { Animated, LayoutAnimation, Platform, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useReducedMotion } from '../reduced-motion';

/** Blurs a view's own drawing (its words), never what's behind it. Not on the web. */
export const blurBy = (radius: Animated.AnimatedInterpolation<number>) =>
  Platform.OS === 'web' ? {} : { filter: [{ blur: radius }] };

const BLURS = Platform.OS !== 'web';
const OUT = 140;
const IN = 220;
/** How far to the side it goes, and how blurred it gets. */
const SLIDE = 24;
const BLUR = 8;

/**
 * Swaps what it shows when `value` changes: the old content blurs, fades and slides out to one
 * side while the new one comes in from the other (from the right when `value` goes up). Reduce
 * Motion just swaps. Only the content blurs, not the video or anything else behind it.
 *
 * It runs on the UI thread, so it's as smooth over a playing video as over a paused one.
 */
export function Swap({
  value,
  render,
  className,
  fill = false,
  glide = true,
}: {
  value: number;
  /** Draws the content for a value (the old one stays up until it has slid out). */
  render: (value: number) => ReactNode;
  className?: string;
  /** Fill the space it's given (a scrolling step); otherwise it sizes to its content. */
  fill?: boolean;
  /**
   * A change in height (more or fewer lines) glides, moving what's around it. It animates whatever
   * else on the screen changes at that moment too, so leave it out where the height is fixed.
   */
  glide?: boolean;
}) {
  const [shown, setShown] = useState(value);
  // -1 to 1 through a swap: 0 is settled.
  const swap = useSharedValue(0);
  const still = useReducedMotion();
  // Reduce Motion: the new content at once.
  if (still && value !== shown) setShown(value);
  useEffect(() => {
    // It's here (or changed its mind on the way out): in from wherever it is.
    if (still || value === shown) {
      swap.set(still ? 0 : withTiming(0, { duration: IN }));
      return;
    }
    const dir = value > shown ? 1 : -1;
    let live = true;
    const arrive = () => {
      if (!live) return;
      // A taller or shorter step moves what's around it smoothly, not in a jump.
      if (glide)
        LayoutAnimation.configureNext(
          LayoutAnimation.create(IN, 'easeInEaseOut', LayoutAnimation.Properties.opacity),
        );
      // Over to the other side, unseen on both, before the new words are up: they come in next.
      swap.set(dir);
      setShown(value);
    };
    swap.set(
      withTiming(-dir, { duration: OUT }, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(arrive);
      }),
    );
    return () => {
      live = false;
    };
  }, [value, shown, swap, still, glide]);

  const moving = useAnimatedStyle(() => {
    const away = Math.abs(swap.get());
    return {
      opacity: 1 - away,
      transform: [{ translateX: swap.get() * SLIDE }],
      ...(BLURS ? { filter: [{ blur: away * BLUR }] } : {}),
    };
  });
  return (
    <View className={className}>
      <Reanimated.View style={[fill ? { flex: 1 } : null, moving]}>{render(shown)}</Reanimated.View>
    </View>
  );
}
