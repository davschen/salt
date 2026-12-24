import { Children, useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useSwipeWatch } from './swipe-watch';

/** This close to a page, in points, you no longer see it move. */
const THERE = 4;

/**
 * The feed's vertical pager: one full-screen page per recipe, following your finger. The phone's own
 * scroll view, not `react-native-pager-view`: that turns a sideways one on its side, and every page in it back.
 *
 * It only says something once a page is there. Whatever we do while it moves (playing the next video is enough)
 * makes it snag; what we do after that nobody sees, unless you've already flipped on.
 */
export function FeedPager({
  first,
  onPage,
  onHold,
  onLet,
  onRest,
  still,
  children,
}: {
  /** The page it opens on. */
  first: number;
  /** Swipes don't turn the page for now. */
  still: boolean;
  /** Another page is there. */
  onPage: (i: number) => void;
  /** A finger is on it; and off it again, with the page still on its way. */
  onHold: () => void;
  onLet: () => void;
  /** It has stopped. */
  onRest: () => void;
  children: ReactNode;
}) {
  const window = useWindowDimensions();
  const [height, setHeight] = useState(window.height);
  const count = Children.count(children);
  const at = useSharedValue(first);
  const watch = useSwipeWatch();

  const near = (y: number) => {
    'worklet';
    return Math.max(0, Math.min(count - 1, Math.round(y / height)));
  };
  const arrive = (y: number) => {
    'worklet';
    const page = near(y);
    if (page === at.get()) return;
    at.set(page);
    watch.there();
    scheduleOnRN(onPage, page);
  };
  const onScroll = useAnimatedScrollHandler({
    onBeginDrag: ({ contentOffset: { y } }) => {
      arrive(y);
      scheduleOnRN(onHold);
      watch.held(y);
    },
    onEndDrag: () => {
      scheduleOnRN(onLet);
      watch.letGo();
    },
    onScroll: ({ contentOffset: { y } }) => {
      watch.moved(y, Math.abs(near(y) * height - y));
      if (Math.abs(y - near(y) * height) < THERE) arrive(y);
    },
    onMomentumEnd: ({ contentOffset: { y } }) => {
      arrive(y);
      scheduleOnRN(onRest);
    },
  });

  return (
    <Animated.ScrollView
      style={{ flex: 1 }}
      onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
      contentOffset={{ x: 0, y: first * height }}
      pagingEnabled
      scrollEnabled={!still}
      scrollsToTop={false}
      showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never"
      onScroll={onScroll}>
      {Children.map(children, (page) => (
        <View style={{ height }}>{page}</View>
      ))}
    </Animated.ScrollView>
  );
}
