import { useRouter, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { useSignedIn } from './use-signed-in';

/** How far (points) or how fast (points a second) a sideways swipe must go to count. */
const DISTANCE = 60;
const SPEED = 500;

/** Which way a finished swipe went: toward what sits on the `left`, the `right`, or neither. */
export function swipeSide(translationX: number, velocityX: number): 'left' | 'right' | null {
  if (translationX > DISTANCE || velocityX > SPEED) return 'left';
  if (translationX < -DISTANCE || velocityX < -SPEED) return 'right';
  return null;
}

export type SwipeTarget = { href: Href; how: 'tab' | 'push' | 'back'; signedIn?: boolean };

/**
 * Sideways swipes between the tabs. Swiping right (finger moves right) goes to `left`, swiping
 * left goes to `right`. Vertical scrolling wins: the swipe only starts once the finger has
 * moved 20 sideways before 15 up or down.
 */
export function TabSwipe({
  left,
  right,
  children,
}: {
  left?: SwipeTarget;
  right?: SwipeTarget;
  children: ReactNode;
}) {
  const router = useRouter();
  const guard = useSignedIn();
  const go = (target?: SwipeTarget) => {
    if (!target) return;
    const run = () => {
      if (target.how === 'back') router.back();
      else if (target.how === 'push') router.push(target.href);
      else router.navigate(target.href);
    };
    if (target.signedIn) guard(run)();
    else run();
  };
  const pan = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-20, 20])
    .failOffsetY([-15, 15])
    .onEnd(({ translationX, velocityX }) => {
      const side = swipeSide(translationX, velocityX);
      if (side) go(side === 'left' ? left : right);
    });
  return (
    <GestureDetector gesture={pan}>
      <View style={{ flex: 1 }}>{children}</View>
    </GestureDetector>
  );
}
