import { ChevronDown } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  measure,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type AnimatedRef,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { useReducedMotion } from '../reduced-motion';
import { Icon } from './icon';

/** Open, and closed a bit quicker (ms). */
const [OPENS, CLOSES] = [300, 220];
const timing = (open: boolean) => {
  // Called on the UI thread, where a plain function ends the app (2026-12-25).
  'worklet';
  return { duration: open ? OPENS : CLOSES, easing: Easing.out(Easing.cubic) };
};
/** A closed list is put in this long after its page, unseen, so that it's ready when you tap (ms). */
const SETTLED = 700;
/** The words are all there after this part of the way: you see lines roll out, not only a fade. */
const SOLID = 1 / 3;

/**
 * Cuts it off. On a phone what's in a `hidden` box is laid out no higher than that box, so a closed list was 0 high
 * and jumped open when it was let go (2026-12-25). In a `scroll` one it keeps its own height; it doesn't scroll.
 */
const CUT = Platform.OS === 'web' ? 'hidden' : 'scroll';

/** What you saw of it: the first change (ms after the tap), how many frames changed, how much of it shows. */
export type Unrolled = { open: boolean; first: number; frames: number; room: number };

/**
 * For a list that opens in place: give it to the `Unroll` and to its row's `UnrollChevron`, and `turn` it from the
 * row's press. The movement starts right there and `open` follows once it's over: a redraw meanwhile costs the
 * first frames, which is how it came to jump open (2026-12-25).
 */
export function useUnroll(
  starts: boolean,
  {
    floor,
    scroll,
    onDone,
  }: {
    /** The list it's in, whose bottom is the last you see of it; else that's the screen's. */
    floor?: AnimatedRef<Animated.ScrollView>;
    /** How far that's scrolled: moved while this opens, it's open at once. */
    scroll?: SharedValue<number>;
    onDone?: (saw: Unrolled) => void;
  } = {},
) {
  const still = useReducedMotion();
  const { height: screen } = useWindowDimensions();
  const [open, setOpen] = useState(starts);
  const [there, setThere] = useState(starts);
  const part = useSharedValue(starts ? 1 : 0);
  /** All of it, and what fits on the screen under its row: the movement is timed over that. */
  const full = useSharedValue(0);
  const room = useSharedValue(0);
  const top = useAnimatedRef<Animated.View>();
  const wanted = useRef(starts);
  /** Tapped before it was put in: it goes once it's laid out. */
  const waits = useRef(false);
  const laid = useRef(false);

  useEffect(() => {
    const id = setTimeout(() => setThere(true), SETTLED);
    return () => clearTimeout(id);
  }, []);

  const saw = useSharedValue({ tapped: 0, first: 0, frames: 0, shown: 0 });
  useAnimatedReaction(
    () => Math.round(part.get() * room.get() * 2) / 2,
    (now, before) => {
      if (before === null || now === before) return;
      const { tapped, first, frames } = saw.get();
      saw.set({
        ...{ tapped, frames: frames + 1, shown: now },
        first: first || performance.now() - tapped,
      });
    },
  );

  const opening = useSharedValue(false);
  const settled = (to: boolean, seen: Unrolled) => {
    if (wanted.current !== to) return;
    setOpen(to);
    onDone?.(seen);
  };
  const go = (to: boolean) => {
    scheduleOnUI(() => {
      'worklet';
      saw.set({ tapped: performance.now(), first: 0, frames: 0, shown: 0 });
      // Turned round halfway, it goes back over the same.
      if (part.get() === 0 || part.get() === 1) {
        const at = measure(top);
        const under = floor ? measure(floor) : null;
        const bottom = under ? under.pageY + under.height : screen;
        const fits = at ? bottom - at.pageY : full.get();
        room.set(Math.max(1, Math.min(full.get(), fits)));
      }
      opening.set(to);
      part.set(
        withTiming(to ? 1 : 0, timing(to), (done) => {
          'worklet';
          if (done) opening.set(false);
          const { first, frames } = saw.get();
          if (done) scheduleOnRN(settled, to, { open: to, first, frames, room: room.get() });
        }),
      );
    });
  };
  useAnimatedReaction(
    () => scroll?.get() ?? 0,
    (now, before) => {
      if (before === null || now === before || !opening.get() || part.get() === 1) return;
      opening.set(false);
      part.set(1);
      const { first, frames } = saw.get();
      scheduleOnRN(settled, true, { open: true, first, frames, room: room.get() });
    },
  );
  const turn = (to: boolean) => {
    if (to === wanted.current) return;
    wanted.current = to;
    if (laid.current) return go(to);
    // Not there yet, so it's drawn now anyway.
    waits.current = to;
    setThere(true);
    setOpen(to);
  };
  const onLayout = (e: LayoutChangeEvent) => {
    full.set(e.nativeEvent.layout.height);
    laid.current = true;
    if (!waits.current) return;
    waits.current = false;
    go(wanted.current);
  };
  /** The row's press. */
  const toggle = () => turn(!wanted.current);
  return { open, turn, toggle, there, still, part, room, top, onLayout };
}
type Unrolling = ReturnType<typeof useUnroll>;

/**
 * What opens in place under its row: it unrolls from under it as it fades in, and what's below slides along. The time
 * is for the part you can see: what's under the screen's edge comes at once after it. Closing is the same backwards,
 * and changed halfway it turns round. Reduce Motion: it only fades. Room above it goes inside: a gap would come at once.
 */
export function Unroll({ by, children }: { by: Unrolling; children: ReactNode }) {
  const { open, there, still, part, room, top, onLayout } = by;
  const style = useAnimatedStyle(() => {
    const p = part.get();
    // All the way open it's as tall as what's in it, whatever that becomes.
    const free = p === 1 || (still && p > 0);
    return {
      opacity: still ? p : Math.min(1, p / SOLID),
      height: free ? 'auto' : still ? 0 : p * room.get(),
      overflow: free ? 'visible' : CUT,
    };
  });
  return (
    <Animated.View
      ref={top}
      collapsable={false}
      style={style}
      pointerEvents={open ? 'auto' : 'none'}
      aria-hidden={!open}>
      {there ? <View onLayout={onLayout}>{children}</View> : null}
    </Animated.View>
  );
}

/** At the end of the row that opens it: down, and turned over once it's open, together with the list. */
export function UnrollChevron({ by: { open, still, part } }: { by: Unrolling }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${(still ? Number(open) : part.get()) * 180}deg` }],
  }));
  return (
    <Animated.View style={style}>
      <Icon icon={ChevronDown} size={20} tone="muted" />
    </Animated.View>
  );
}
