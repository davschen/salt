import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useNowPlaying } from '@/lib/now-playing';
import { GROW, grown, growTo, TALL, usePreview } from '@/lib/preview';

import { Player } from './player';

/** A recipe before it's published, in the player as fans will see it. */
export function PreviewScreen() {
  const recipe = usePreview((p) => p.recipe);
  const { over } = useLocalSearchParams<{ over?: string }>();
  if (!recipe) return null;
  return over ? <Over /> : <Player recipe={recipe} preview />;
}

/**
 * Opened from the video at the top of the new recipe, which grows into it underneath: see
 * `grown`. Swipe down, ✕ or Android's back shrinks it into the top again.
 */
function Over() {
  const recipe = usePreview((p) => p.recipe)!;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const scrubbing = useNowPlaying((s) => s.scrubbing);
  const travel = height * (1 - TALL);
  const [leaving, setLeaving] = useState(false);
  const leave = useCallback(() => setLeaving(true), []);
  useEffect(() => {
    if (!leaving) return;
    growTo(0);
    const id = setTimeout(() => router.back(), GROW);
    return () => clearTimeout(id);
  }, [leaving, router]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      leave();
      return true;
    });
    return () => back.remove();
  }, [leave]);

  const down = Gesture.Pan()
    .enabled(!scrubbing && !leaving)
    .activeOffsetY(20)
    .failOffsetY(-10)
    .failOffsetX([-20, 20])
    .onUpdate(({ translationY }) => {
      grown.set(1 - Math.min(1, Math.max(0, translationY / travel)));
    })
    .onEnd(({ translationY, velocityY }) => {
      if (translationY > 120 || velocityY > 800) scheduleOnRN(leave);
      else growTo(1);
    })
    .onFinalize((_, success) => {
      if (!success && grown.get() < 1) growTo(1);
    });
  // The words and buttons come once the video is nearly there, and go first.
  const words = useAnimatedStyle(() => ({
    flex: 1,
    opacity: interpolate(grown.get(), [0.6, 1], [0, 1], 'clamp'),
  }));
  return (
    <GestureDetector gesture={down}>
      <Animated.View style={{ flex: 1 }}>
        <Animated.View style={words}>
          <Player recipe={recipe} preview over />
        </Animated.View>
        {/* The new recipe's own ✕ shows through from below: here it means back to the recipe. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close preview"
          onPress={leave}
          className="absolute left-0 w-20"
          style={{ top: insets.top, height: 56 }}
        />
      </Animated.View>
    </GestureDetector>
  );
}
