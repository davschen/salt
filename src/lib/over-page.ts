import { createContext, type ReactNode } from 'react';
import {
  Easing,
  interpolate,
  makeMutable,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Gesture } from 'react-native-gesture-handler';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { changeOver, dropOver, nextNumber, useOvers } from './recipe-layer';

/*
 * A creator's page over the video it was opened from (owner, 2026-12-30): it slides in from the right over a video
 * that stands still, and back off it. iOS's own way moves the page underneath along, so this one is ours, in the
 * layers at the root (`recipe-layer.ts`). Only one moves at a time, so one set of numbers does for all.
 */
/** How far it's in, in points: 0 is out of sight, the screen's width all the way. */
export const into = makeMutable(0);
/** Where it goes once it's drawn: in, back out, or wherever the finger is. */
export const goal = makeMutable<'in' | 'out' | 'finger'>('finger');
const drawn = makeMutable(false);
/** A finger brings it in with this much already gone, so that it starts at the very edge. */
const SLOP = 20;
const SLIDE = 350;

/** What a page of a creator needs to be drawn over a video. */
export type OverPageProps = {
  creatorId: string;
  over: true;
  /** All the way in. */
  there?: boolean;
  onBack: () => void;
  /** Where it's scrolled to at first, and as it is. */
  from?: number;
  onAt?: (y: number) => void;
};
/** Draws the page, which is a feature of its own: the root layout says how. */
export const OverPage = createContext<((props: OverPageProps) => ReactNode) | null>(null);

const top = () => useOvers.getState().pages.findLast((o) => o.away === 'no');
const arrived = () => {
  const page = top();
  if (page) changeOver(page.n, { state: 'there' });
};
const left = () => {
  const page = top();
  if (page) dropOver(page.n);
};

/**
 * How long the rest of the way takes: at the speed the finger had (this curve starts at three times its average),
 * and never longer than by itself. Not a spring: its slow end left a hairline of the page at the edge.
 */
export const restOf = (left: number, velocity: number) => {
  'worklet';
  return velocity > 0 ? Math.max(120, Math.min(SLIDE, (3000 * left) / velocity)) : SLIDE;
};
/** Lets it go: the rest of the way in or out. `velocity` is the finger's, to the left. */
const finish = (width: number, velocity = 0) => {
  'worklet';
  const to = goal.get() === 'in' ? width : 0;
  const duration = to ? restOf(width - into.get(), velocity) : restOf(into.get(), -velocity);
  into.set(
    withTiming(to, { duration, easing: Easing.out(Easing.cubic) }, (finished) => {
      'worklet';
      if (finished) scheduleOnRN(to ? arrived : left);
    }),
  );
};

const mount = (creatorId: string) => {
  if (useOvers.getState().pages.some((o) => o.state === 'coming')) return;
  useOvers.setState(({ pages }) => ({
    pages: [...pages, { n: nextNumber(), creatorId, state: 'coming', away: 'no' }],
  }));
};

/** By itself: their name or photo was tapped. */
export function openOver(creatorId: string) {
  into.set(0);
  drawn.set(false);
  goal.set('in');
  mount(creatorId);
}
export function closeOver(still: SharedValue<boolean>, width: number) {
  goal.set('out');
  into.set(width);
  still.set(false);
  scheduleOnUI(finish, width);
}

/** What letting go does: far or fast enough, either way. `moved` and `velocity` are in the direction it goes. */
export const goesOn = (moved: number, velocity: number, width: number) => {
  'worklet';
  return velocity > 500 || (velocity > -500 && moved > width / 3);
};

/** On the video: a finger to the left pulls their page in. `creator` says whose, when it starts. */
export const pullIn = (creator: () => string, width: number, enabled: boolean) => {
  const start = () => mount(creator());
  return Gesture.Pan()
    .enabled(enabled)
    .activeOffsetX(-SLOP)
    .failOffsetX(12)
    .failOffsetY([-15, 15])
    .onStart(() => {
      into.set(0);
      drawn.set(false);
      goal.set('finger');
      scheduleOnRN(start);
    })
    .onUpdate(({ translationX }) => {
      into.set(Math.max(0, Math.min(width, -translationX - SLOP)));
    })
    .onEnd(({ velocityX }) => {
      goal.set(goesOn(into.get(), -velocityX, width) ? 'in' : 'out');
      if (drawn.get()) finish(width, -velocityX);
    })
    .onFinalize((_, success) => {
      if (success || goal.get() !== 'finger') return;
      goal.set('out');
      if (drawn.get()) finish(width);
    });
};

/** On the page: a finger to the right, anywhere, pulls it off. `still`: it's all the way there, and not part of this. */
export const pullOff = (still: SharedValue<boolean>, from: SharedValue<number>, width: number) =>
  Gesture.Pan()
    .activeOffsetX(12)
    .failOffsetX(-12)
    .failOffsetY([-15, 15])
    .onStart(({ translationX }) => {
      if (still.get()) into.set(width);
      goal.set('finger');
      still.set(false);
      from.set(into.get() + translationX);
    })
    .onUpdate(({ translationX }) => {
      into.set(Math.max(0, Math.min(width, from.get() - translationX)));
    })
    .onEnd(({ velocityX }) => {
      const off = goesOn(width - into.get(), velocityX, width);
      goal.set(off ? 'out' : 'in');
      finish(width, -velocityX);
    })
    .onFinalize((_, success) => {
      if (success || goal.get() !== 'finger') return;
      goal.set('in');
      finish(width);
    });

/** It's drawn, off the edge: a tap or a flick that was waiting for it goes on. */
export const nowDrawn = (width: number) => {
  'worklet';
  if (drawn.get()) return;
  drawn.set(true);
  if (goal.get() !== 'finger') finish(width);
};
/** Where it is, with `x` in. (A style only follows the values it reads itself.) With Reduce Motion it fades where it stands. */
export const slidAt = (x: number, width: number, fades: boolean) => {
  'worklet';
  return fades
    ? { opacity: interpolate(x, [0, width], [0, 1], 'clamp'), transform: [{ translateX: 0 }] }
    : { opacity: 1, transform: [{ translateX: width - x }] };
};
