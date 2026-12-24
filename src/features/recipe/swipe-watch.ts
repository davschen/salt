import { useEffect, useState } from 'react';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { logEvent } from '@/data';

/** Longer than this between two frames shows. */
const STALL = 25;
/** Held still under a finger nothing moves, and that's no stall: this many points on, it is. */
const JUMP = 8;
const TOGETHER = 5;

/** One swipe in the log. `worst` is its longest time without a new frame, `left` the points it still had to go. */
type Swipe = {
  ms: number;
  frames: number;
  stalls: number;
  worst: number;
  left: number;
  held: boolean;
};

const send = (told: Swipe[]) => {
  if (told.length) logEvent('info', 'feed', 'swipes', { swipes: told.splice(0) });
};

/**
 * Whether the feed keeps up, measured where it counts: on the phone, frame by frame, from the finger down to
 * the next page there. In the logs as `feed`. To go once the owner calls it smooth.
 */
export function useSwipeWatch() {
  const [told] = useState<Swipe[]>(() => []);
  const tell = (swipe: Swipe) => {
    told.push(swipe);
    if (told.length >= TOGETHER) send(told);
  };
  useEffect(() => () => send(told), [told]);

  const now = useSharedValue({ on: false, held: false, since: 0, last: 0, y: 0 });
  const sum = useSharedValue({ frames: 0, stalls: 0, worst: 0, left: 0, held: false });
  return {
    held: (y: number) => {
      'worklet';
      const t = Date.now();
      now.set({ on: true, held: true, since: t, last: t, y });
      sum.set({ frames: 0, stalls: 0, worst: 0, left: 0, held: false });
    },
    letGo: () => {
      'worklet';
      now.set({ ...now.get(), held: false });
    },
    moved: (y: number, left: number) => {
      'worklet';
      const { on, held, since, last, y: was } = now.get();
      if (!on) return;
      const t = Date.now();
      const gap = held && Math.abs(y - was) < JUMP ? 0 : t - last;
      const so = sum.get();
      sum.set({
        frames: so.frames + 1,
        stalls: so.stalls + (gap > STALL ? 1 : 0),
        ...(gap > so.worst
          ? { worst: gap, left: Math.round(left), held }
          : { worst: so.worst, left: so.left, held: so.held }),
      });
      now.set({ on, held, since, last: t, y });
    },
    there: () => {
      'worklet';
      const { on, since, last } = now.get();
      if (!on) return;
      now.set({ ...now.get(), on: false });
      scheduleOnRN(tell, { ms: last - since, ...sum.get() });
    },
  };
}
