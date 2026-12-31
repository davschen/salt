import { HeaderHeightContext } from 'expo-router/react-navigation';
import { useContext } from 'react';
import { Platform, View, type ScrollViewProps } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useScrollOffset,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TopBlur } from '@/ui';

/** How far the blur goes on below the clock, or below the buttons and the title there. */
export const TAIL = 12;

/** The lower end of what floats at the top: the system's bar, or the clock. */
export function useEdge() {
  const { top } = useSafeAreaInsets();
  return useContext(HeaderHeightContext) || top;
}

/** The blur comes as soon as something goes under it. `y`: how far the page has scrolled. */
export const useBlurIn = (y: SharedValue<number>) =>
  useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [0, 12], [0, 1], 'clamp') }));

/**
 * A page that scrolls, up to the top of the phone and into a soft blur there (`TopBlur`), under the system's floating
 * back button, title and buttons. `edge`: where its own begin, on a page without the system's bar. `from`: where it's
 * scrolled to at first.
 */
export function Page({
  edge,
  from = 0,
  children,
  contentContainerStyle,
  ...rest
}: ScrollViewProps & { edge?: number; from?: number }) {
  const insets = useSafeAreaInsets();
  const bar = useEdge();
  // iPhone knows best how high its bar is: it makes the room itself, at both ends.
  const itself = Platform.OS === 'ios' && edge === undefined;
  const at = edge ?? bar;
  const list = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(list);
  const y = useSharedValue(from);
  useAnimatedReaction(
    () => offset.get(),
    (now, was) => {
      if (was !== null && now !== was) y.set(itself ? now + at : now);
    },
  );
  const shown = useBlurIn(y);
  return (
    <View className="flex-1 bg-background">
      <Animated.ScrollView
        ref={list}
        className="flex-1"
        scrollEventThrottle={16}
        contentInsetAdjustmentBehavior={itself ? 'automatic' : 'never'}
        scrollIndicatorInsets={itself ? undefined : { top: at }}
        contentOffset={from ? { x: 0, y: from } : undefined}
        {...rest}
        contentContainerStyle={[
          itself ? { paddingBottom: 24 } : { paddingTop: at, paddingBottom: insets.bottom + 24 },
          contentContainerStyle,
        ]}>
        {children}
      </Animated.ScrollView>
      <TopBlur height={at + TAIL} style={shown} />
    </View>
  );
}
