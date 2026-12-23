import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useNowPlaying } from '@/lib/now-playing';
import { GROW, grown, growTo, loose, pushed, settle, TALL, usePreview } from '@/lib/preview';

import { Player } from './player';

/** A recipe before it's published, in the player as fans will see it. */
export function PreviewScreen() {
  const recipe = usePreview((p) => p.recipe);
  const { over } = useLocalSearchParams<{ over?: string }>();
  if (!recipe) return null;
  return over ? <Over /> : <Player recipe={recipe} preview />;
}

/** One for everything that flies home, without swinging past it. */
const SPRING = { duration: 420, dampingRatio: 1 };

/**
 * Opened from the video at the top of the new recipe, which grows into it underneath: see
 * `grown`. Swipe down, ‹ or Android's back shrinks it into the top again; drag it right and it's
 * in your hand.
 */
function Over() {
  const recipe = usePreview((p) => p.recipe)!;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const scrubbing = useNowPlaying((s) => s.scrubbing);
  const travel = height * (1 - TALL);
  const [leaving, setLeaving] = useState(false);
  const leave = useCallback(() => setLeaving(true), []);
  const settled = usePreview((p) => p.settled);
  const landed = useCallback(() => {
    router.back();
    settle();
  }, [router]);
  useEffect(() => {
    if (!leaving) return;
    usePreview.setState({ open: false });
    growTo(0);
    const id = setTimeout(landed, GROW);
    return () => clearTimeout(id);
  }, [leaving, landed]);
  const flying = useCallback(() => usePreview.setState({ open: false }), []);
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
      pushed.set(grown.get());
    })
    .onEnd(({ translationY, velocityY }) => {
      if (translationY > 120 || velocityY > 800) scheduleOnRN(leave);
      else growTo(1);
    })
    .onFinalize((_, success) => {
      if (!success && grown.get() < 1) growTo(1);
    });
  // To the right, the video comes loose: it follows the finger and gets smaller, over the recipe it
  // came from. Let go and it glides back into its place there; a tiny, slow drag goes nowhere.
  const right = Gesture.Pan()
    .enabled(!scrubbing && !leaving && settled)
    .activeOffsetX(16)
    .failOffsetX(-10)
    .failOffsetY([-16, 16])
    .onStart(() => {
      // Still covered, so nobody sees it come back.
      pushed.set(0);
    })
    .onUpdate(({ translationX, translationY }) => {
      loose.x.set(Math.max(0, translationX));
      loose.y.set(translationY);
      const far = Math.hypot(Math.max(0, translationX), translationY) / width;
      loose.scale.set(1 - 0.45 * Math.min(1, far));
    })
    .onEnd(({ translationX, velocityX, velocityY }) => {
      const home = translationX > width * 0.2 || (translationX > 20 && velocityX > 500);
      loose.x.set(withSpring(0, { ...SPRING, velocity: velocityX }));
      loose.y.set(withSpring(0, { ...SPRING, velocity: velocityY }));
      if (home) {
        scheduleOnRN(flying);
        loose.scale.set(withSpring(1, SPRING));
        grown.set(withSpring(0, SPRING, () => scheduleOnRN(landed)));
      } else
        loose.scale.set(
          withSpring(1, SPRING, (done) => {
            // Covered again.
            if (done) pushed.set(1);
          }),
        );
    });
  // The words and buttons come once the video is nearly there, and go first.
  const words = useAnimatedStyle(() => ({
    flex: 1,
    opacity:
      interpolate(grown.get(), [0.6, 1], [0, 1], 'clamp') *
      interpolate(loose.scale.get(), [0.97, 1], [0, 1], 'clamp'),
  }));
  return (
    <GestureDetector gesture={Gesture.Race(right, down)}>
      <Animated.View style={{ flex: 1 }}>
        <Animated.View style={words}>
          <Player recipe={recipe} preview over />
        </Animated.View>
        {/* The new recipe's own ✕ shows through from below, as a ‹ for now. */}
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
