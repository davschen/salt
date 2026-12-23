import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, useWindowDimensions } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { flightDrag, wordsAt } from '@/lib/flight';
import { useNowPlaying } from '@/lib/now-playing';
import { flight, GROW, grown, growTo, loose, pushed, settle, usePreview } from '@/lib/preview';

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
 * `grown`. Drag it right or down and it's in your hand, and flies home when you let go; ‹ or
 * Android's back shrinks it into the top again.
 */
function Over() {
  const recipe = usePreview((p) => p.recipe)!;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const scrubbing = useNowPlaying((s) => s.scrubbing);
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

  const drag = flightDrag(flight, {
    enabled: !scrubbing && !leaving && settled,
    ...{ down: true, width },
    onStart: () => {
      'worklet';
      // Still covered, so nobody sees it come back.
      pushed.set(0);
    },
    onStay: () => {
      'worklet';
      // Covered again.
      pushed.set(1);
    },
    ...{ onHome: flying, onLanded: landed },
  });
  const words = useAnimatedStyle(() => ({
    flex: 1,
    opacity: wordsAt(grown.get(), loose.scale.get()),
  }));
  return (
    <GestureDetector gesture={drag}>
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
