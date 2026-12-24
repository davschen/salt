import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { aboveTabBar } from '@/lib/layout';
import { useCalendarFlow } from '@/lib/calendar-flow';
import { go } from '@/lib/recipe-layer';
import { Avatar, Button, Sheet, Text, useReducedMotion } from '@/ui';

import { AddDrawer } from './add-drawer';

/**
 * Mounted once at the root: the add drawer (which day and meal), and the bar that explains a
 * paid recipe needs a subscription first. State: `@/lib/calendar-flow`.
 */
export function CalendarFlow() {
  const { entryId, drawer, close } = useCalendarFlow();
  return (
    <>
      <LockedBar />
      <Sheet open={drawer} onClose={close} label="Add to calendar">
        {entryId ? <AddDrawer entryId={entryId} /> : null}
      </Sheet>
    </>
  );
}

/**
 * "Subscribe to … to add this": slides up from below the screen to just above the tab bar,
 * goes back down by itself after a few seconds, on Subscribe, or when swiped down.
 */
function LockedBar() {
  const insets = useSafeAreaInsets();
  const shadow = useCSSVariable('--shadow-float') as string | undefined;
  const still = useReducedMotion();
  const { locked, lockedRecipe, lapsed, hideLocked } = useCalendarFlow();
  const bottom = aboveTabBar(insets.bottom);
  const [height, setHeight] = useState(120);
  const [y] = useState(() => new Animated.Value(0));
  const away = height + bottom + 24;

  // Slides away, then clears the bar from the store.
  const dismiss = () => {
    if (still) return hideLocked();
    Animated.timing(y, {
      toValue: away,
      duration: 220,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => finished && hideLocked());
  };

  // In from below the screen whenever a creator is set; out by itself after a few seconds.
  useEffect(() => {
    if (!locked) return;
    y.setValue(still ? 0 : away);
    if (!still)
      Animated.spring(y, { toValue: 0, useNativeDriver: true, speed: 16, bounciness: 4 }).start();
    const t = setTimeout(dismiss, 5000);
    return () => clearTimeout(t);
    // Runs per bar shown; its height and the motion setting don't restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked, lapsed]);

  // Swipe down to dismiss; a short drag springs back.
  const pan = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetY(8)
    .onUpdate((e) => y.setValue(Math.max(0, e.translationY)))
    .onEnd((e) => {
      if (e.translationY > 40 || e.velocityY > 600) dismiss();
      else
        Animated.spring(y, { toValue: 0, useNativeDriver: true, speed: 20, bounciness: 4 }).start();
    });

  if (!locked) return null;
  const creator = locked;
  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        pointerEvents="box-none"
        className="absolute inset-x-0 px-5"
        style={{ bottom, transform: [{ translateY: y }] }}>
        <View
          accessibilityLiveRegion="polite"
          accessibilityHint="Swipe down to dismiss"
          onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
          className="flex-row items-center gap-3 rounded-lg border border-surface-subtle bg-surface py-2.5 pr-2.5 pl-3"
          style={{ boxShadow: shadow }}>
          <Avatar name={creator.name} photo={creator.photo} size="md" />
          <Text variant="label" className="flex-1">
            {lapsed
              ? `Your subscription to ${creator.name} ended. Resubscribe to cook this.`
              : `Subscribe to ${creator.name} to add this to your calendar`}
          </Text>
          <Button
            label={lapsed ? 'Resubscribe' : 'Subscribe'}
            size="sm"
            onPress={() => {
              hideLocked();
              go(
                router,
                `/subscribe/${creator.id}${lockedRecipe ? `?recipe=${lockedRecipe}` : ''}`,
              );
            }}
          />
        </View>
      </Animated.View>
    </GestureDetector>
  );
}
