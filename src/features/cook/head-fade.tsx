import { LinearGradient } from 'expo-linear-gradient';
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

/** The button's place (8 under the status bar, 46 high), and how far the page fades in below it. */
const [BUTTON, FADES] = [54, 20];

/**
 * Behind a floating ‹ or ✕: the page's own colour, fading out below it, so what scrolls goes under the
 * header and not through the button. Over a video at the top (`after`: its height) only once that's gone.
 */
export function HeadFade({ scroll, after = 0 }: { scroll?: SharedValue<number>; after?: number }) {
  const { top } = useSafeAreaInsets();
  const bg = useCSSVariable('--color-background') as string;
  const height = top + BUTTON + FADES;
  const style = useAnimatedStyle(() => ({
    opacity:
      scroll && after
        ? interpolate(scroll.get(), [after - height, after - height + FADES], [0, 1], 'clamp')
        : 1,
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', top: 0, left: 0, right: 0, height }, style]}>
      <LinearGradient
        colors={[bg, bg, `${bg}00`]}
        locations={[0, 1 - FADES / height, 1]}
        style={{ flex: 1 }}
      />
    </Animated.View>
  );
}
