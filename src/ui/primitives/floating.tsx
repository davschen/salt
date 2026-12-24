import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useCSSVariable } from 'uniwind';

import { useReducedMotion } from '../reduced-motion';

/** Between any two things in the stack, and between it and what's under it. */
export const FLOAT_GAP = 12;
/** It comes up from this far below its place, and leaves the same way. */
const RISE = 24;
/** Dragged this far (points), or this fast (points a second), it's let go for good. */
const [FAR, FAST] = [24, 500];
const SOFT = { duration: 380, dampingRatio: 0.82 };
const OUT = 200;

/** The one shadow of everything that floats. A style: the class doesn't draw two layers on a phone. */
export const useFloatShadow = () => ({
  boxShadow: useCSSVariable('--shadow-float') as string | undefined,
});

/**
 * One thing in the stack that floats at the bottom: the bar (Continue cooking, Subscribe) or, over it,
 * the toast. All of them come and go alike, whatever ends them: up on a soft spring as they fade in,
 * and back. When `bottom` changes it slides to its new place; when `id` does, the old one leaves first.
 */
export function Floating<T>({
  item,
  id,
  bottom,
  children,
  onAway,
  stay,
  className = '',
}: {
  /** What it shows; null: nothing (any more). */
  item: T | null;
  id: string | null;
  /** Its lower edge, from the bottom of the screen. */
  bottom: number;
  children: (item: T) => ReactNode;
  /** Clears it where it's kept. With it, it can be dragged away: down, or to either side. */
  onAway?: () => void;
  /** Goes by itself after this long (ms), not counting while it's held. */
  stay?: number;
  className?: string;
}) {
  const still = useReducedMotion();
  const { width } = useWindowDimensions();
  // The last one there was: it's still drawn on its way out.
  const [shown, setShown] = useState<{ id: string; item: T } | null>(null);
  const here = useSharedValue(0);
  const place = useSharedValue(bottom);
  const x = useSharedValue(0);
  const y = useSharedValue(0);

  const shownId = shown?.id ?? null;
  const live = id !== null && id === shownId;
  // Kept up with while it's here; the next one waits until it has left.
  if (id !== null && item !== null && (live ? shown?.item !== item : !shown))
    setShown({ id, item });

  useEffect(() => {
    if (id === shownId) {
      // A new one, not one that was on its way out: the last may have been dragged off.
      if (id !== null && here.get() === 0) {
        x.set(0);
        y.set(0);
      }
      if (id !== null) here.set(still ? withTiming(1, { duration: OUT }) : withSpring(1, SOFT));
      return;
    }
    if (shownId !== null) {
      here.set(
        withTiming(0, { duration: OUT }, (done) => {
          if (done) scheduleOnRN(setShown, null);
        }),
      );
      return;
    }
  }, [id, shownId, still, here, x, y]);

  // It starts where it belongs, and slides when the stack under it changes.
  const placed = useRef(false);
  useEffect(() => {
    place.set(placed.current && !still ? withSpring(bottom, SOFT) : bottom);
    placed.current = shownId !== null;
  }, [bottom, shownId, still, place]);

  const [held, setHeld] = useState(false);
  const rest = useRef(0);
  useEffect(() => {
    rest.current = stay ?? 0;
  }, [shownId, stay]);
  useEffect(() => {
    if (!live || held || !stay || !onAway) return;
    const since = Date.now();
    const id = setTimeout(onAway, rest.current);
    return () => {
      clearTimeout(id);
      // Let go again, it stays at least long enough to see.
      rest.current = Math.max(800, rest.current - (Date.now() - since));
    };
    // A new `onAway` on each draw isn't a new one to wait for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, shownId, held, stay]);

  const drag = Gesture.Pan()
    .enabled(Boolean(onAway) && live)
    .activeOffsetX([-8, 8])
    .activeOffsetY([-8, 8])
    .onStart(() => {
      scheduleOnRN(setHeld, true);
    })
    .onUpdate((e) => {
      x.set(e.translationX);
      // Up isn't a way out: it gives a little.
      y.set(e.translationY > 0 ? e.translationY : e.translationY / 6);
    })
    .onEnd((e) => {
      const side = Math.abs(e.translationX) > e.translationY;
      const far = side ? Math.abs(e.translationX) : e.translationY;
      const fast = side ? e.velocityX * Math.sign(e.translationX || 1) : e.velocityY;
      if (onAway && (far > FAR || (far > 0 && fast > FAST))) {
        // On the way it was going.
        if (side) x.set(withTiming(Math.sign(e.translationX) * width, { duration: OUT }));
        else y.set(withTiming(e.translationY + 120, { duration: OUT }));
        scheduleOnRN(onAway);
      } else {
        x.set(withSpring(0, SOFT));
        y.set(withSpring(0, SOFT));
      }
    })
    .onFinalize(() => {
      scheduleOnRN(setHeld, false);
    });

  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, here.get()),
    transform: [
      { translateX: x.get() },
      { translateY: y.get() - place.get() + (still ? 0 : (1 - here.get()) * RISE) },
    ],
  }));
  if (!shown) return null;
  return (
    <GestureDetector gesture={drag}>
      <Animated.View
        pointerEvents={live ? 'box-none' : 'none'}
        onAccessibilityEscape={onAway}
        className="absolute inset-x-5 bottom-0"
        style={style}>
        <View pointerEvents="box-none" className={className}>
          {children(live && item !== null ? item : shown.item)}
        </View>
      </Animated.View>
    </GestureDetector>
  );
}
