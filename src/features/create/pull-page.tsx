import { Platform, useWindowDimensions, View, type ScrollViewProps } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type AnimatedRef,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { grown, growTo, pushed, pushAt, scrollY, TALL, usePreview } from '@/lib/preview';
import { useReducedMotion } from '@/ui';

const IOS = Platform.OS === 'ios';
/** A pull this far (points), or this fast (points a millisecond), opens the preview. */
const PULL = 90;
const FAST = 1.2;

/**
 * The new recipe's page. Pulled down from its top, the video there grows with the finger and opens
 * into the preview (`onPull`). The page moves down out of the video's way; the video itself, which
 * is in it, takes that back (`NewVideo`).
 */
export function PullPage({
  page,
  pullable,
  onPull,
  children,
  ...rest
}: Omit<ScrollViewProps, 'onScroll' | 'style'> & {
  page: AnimatedRef<Animated.ScrollView>;
  /** Not while you type, nor before there's a recipe. */
  pullable: boolean;
  onPull: () => void;
}) {
  const { height } = useWindowDimensions();
  const travel = height * (1 - TALL);
  const still = useReducedMotion();
  const open = usePreview((p) => p.open);
  /** A pull that began with the page at its top. */
  const fromTop = useSharedValue(false);
  // On iOS the pull is the page's own bounce, so it feels like any other. A drag that began lower
  // down only bounces, even without lifting the finger.
  const onScroll = useAnimatedScrollHandler({
    onScroll: ({ contentOffset }) => {
      scrollY.set(contentOffset.y);
    },
    onBeginDrag: ({ contentOffset }) => {
      fromTop.set(pullable && contentOffset.y <= 0.5);
    },
    onEndDrag: ({ contentOffset: { y }, velocity }) => {
      if (!fromTop.get() || !IOS) return;
      fromTop.set(false);
      if (y > -PULL && !(y < -30 && (velocity?.y ?? 0) < -FAST)) return;
      // It goes on from the size the bounce has given it.
      if (!still) {
        grown.set(Math.max(grown.get(), Math.min(1, -y / travel)));
        pushed.set(grown.get());
      }
      scheduleOnRN(onPull);
    },
  });
  // Android's pages don't bounce: a pan of our own.
  const scrolls = Gesture.Native();
  const pull = Gesture.Pan()
    .simultaneousWithExternalGesture(scrolls)
    .enabled(pullable)
    .activeOffsetY(12)
    .failOffsetY(-8)
    .failOffsetX([-16, 16])
    .onBegin(() => {
      fromTop.set(scrollY.get() <= 0);
    })
    .onUpdate(({ translationY }) => {
      if (!fromTop.get() || still) return;
      grown.set(Math.min(1, Math.max(0, translationY / travel)));
      pushed.set(grown.get());
    })
    .onEnd(({ translationY, velocityY }) => {
      if (!fromTop.get()) return;
      fromTop.set(false);
      if (translationY > 120 || velocityY > 800) scheduleOnRN(onPull);
      else growTo(0);
    })
    .onFinalize(() => {
      // Taken over by something else on the way.
      if (fromTop.get() && grown.get() > 0) growTo(0);
      fromTop.set(false);
    });
  const moved = useAnimatedStyle(() => ({
    transform: [{ translateY: pushAt(travel, pushed.get(), scrollY.get()) }],
  }));
  const list = (
    <Animated.ScrollView
      ref={page}
      onScroll={onScroll}
      scrollEventThrottle={16}
      overScrollMode="never"
      // The video may grow past the list. (On the web nothing scrolls then.)
      style={Platform.OS !== 'web' || open ? { overflow: 'visible' } : undefined}
      {...rest}>
      {children}
    </Animated.ScrollView>
  );
  const all = (
    <View className="flex-1">
      <Animated.View style={[{ flex: 1 }, moved]}>
        {IOS ? list : <GestureDetector gesture={scrolls}>{list}</GestureDetector>}
      </Animated.View>
    </View>
  );
  return IOS ? all : <GestureDetector gesture={pull}>{all}</GestureDetector>;
}
