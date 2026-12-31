import { usePathname } from 'expo-router';
import { useContext, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';

import { closeOver, goal, into, nowDrawn, OverPage, pullOff, slidAt } from '@/lib/over-page';
import { phoneCorner } from '@/lib/phone-corners';
import { changeOver, dropOver, scrolled, useOvers, useLayers, type Over } from '@/lib/recipe-layer';
import { useReducedMotion } from '@/ui';

/** A creator's page over the video it was opened from: how it moves is in `over-page.ts`. */
export function OverCreator({ over }: { over: Over }) {
  const { n, creatorId, state, away } = over;
  const draw = useContext(OverPage);
  const screen = useWindowDimensions();
  const { width } = screen;
  const fades = useReducedMotion();
  const pathname = usePathname();
  const [base] = useState(pathname);
  /** All the way in: what another one does doesn't move it. */
  const still = useSharedValue(false);
  const from = useSharedValue(0);
  const video = useLayers((s) => s.layers.some((l) => l.n > n && l.state !== 'landed'));
  const another = useOvers((s) => s.pages.some((o) => o.n > n));
  const usable = away === 'no' && !video && !another;

  useAnimatedReaction(
    // In, and nobody is moving it.
    () => goal.get() === 'in' && into.get() >= width,
    (now) => {
      if (now) still.set(true);
    },
  );
  useEffect(() => {
    // One frame later it's really on the phone.
    const id = requestAnimationFrame(() => scheduleOnUI(nowDrawn, width));
    return () => cancelAnimationFrame(id);
  }, [width]);
  useEffect(() => {
    if (away === 'back' && pathname === base) changeOver(n, { away: 'no' });
    // Something else took over the page underneath (a notification, a tab).
    if (away === 'no' && pathname !== base) dropOver(n);
  }, [away, pathname, base, n]);
  // VoiceOver goes on in the page, and looks again where things are: they came from outside the screen.
  const page = useRef<ComponentRef<typeof View>>(null);
  const there = state === 'there';
  useEffect(() => {
    if (there && page.current && Platform.OS !== 'web')
      AccessibilityInfo.sendAccessibilityEvent(page.current, 'focus');
  }, [there]);
  const close = () => {
    if (there) closeOver(still, width);
  };
  useEffect(() => {
    if (!usable) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => back.remove();
  });

  const corner = phoneCorner(screen);
  const slid = useAnimatedStyle(() => slidAt(still.get() ? width : into.get(), width, fades));
  // At rest it's simply the screen: its corners are the phone's to cut.
  const round = useAnimatedStyle(() => ({ borderRadius: still.get() || fades ? 0 : corner }));
  if (!draw) return null;
  return (
    <View
      ref={page}
      accessibilityViewIsModal={usable}
      pointerEvents={away === 'away' ? 'none' : 'box-none'}
      style={[StyleSheet.absoluteFill, { opacity: away === 'away' ? 0 : 1 }]}>
      <GestureDetector gesture={pullOff(still, from, width).enabled(usable)}>
        <Animated.View className="absolute inset-0 bg-background shadow-page" style={[slid, round]}>
          <Animated.View className="flex-1 overflow-hidden bg-background" style={round}>
            {draw({ creatorId, over: true, there, onBack: close, onAt: (y) => scrolled.set(n, y) })}
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
