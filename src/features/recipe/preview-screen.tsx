import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { flightDrag, looseAt, wordsAt } from '@/lib/flight';
import { useNowPlaying } from '@/lib/now-playing';
import {
  flight,
  GROW,
  grown,
  growTo,
  loose,
  pushed,
  settle,
  TALL,
  usePreview,
} from '@/lib/preview';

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
  const { width, height } = useWindowDimensions();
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
    ...{ ways: 'down', width },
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
  // They grow out of the video at the top with it, and stay on it in your hand.
  const screen = { width, height };
  const spot = { w: width, h: height * TALL };
  const here = useSharedValue(0);
  useEffect(() => here.set(withTiming(1, { duration: 180 })), [here]);
  const stage = useAnimatedStyle(() => looseAt(loose.x.get(), loose.y.get(), loose.scale.get()));
  const words = useAnimatedStyle(() => wordsAt(grown.get(), spot, screen));
  const arrive = useAnimatedStyle(() => ({ opacity: here.get() }));
  return (
    <GestureDetector gesture={drag}>
      <Animated.View style={{ flex: 1 }}>
        <Animated.View style={[StyleSheet.absoluteFill, arrive]}>
          <Animated.View style={[{ flex: 1 }, stage]}>
            <Animated.View style={[{ flex: 1 }, words]}>
              <Player recipe={recipe} preview over />
            </Animated.View>
          </Animated.View>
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
