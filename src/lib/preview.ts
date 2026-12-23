import type { VideoPlayer } from 'expo-video';
import { makeMutable, withTiming } from 'react-native-reanimated';
import { create } from 'zustand';

import type { Recipe } from '@/data';

/**
 * The recipe being previewed before it's published: the create feature sets it, the player shows it.
 * `player` is the one already playing its video at the top of the new recipe.
 */
export const usePreview = create<{
  recipe: Recipe | null;
  player: VideoPlayer | null;
  /** Grown out of the video at the top, until it's on its way back. */
  open: boolean;
  /** All the way there, and the page ready behind it. */
  settled: boolean;
}>(() => ({ recipe: null, player: null, open: false, settled: false }));

/*
 * The video at the top of a new recipe grows into the preview. The new-recipe screen draws it at
 * both ends; the preview is a see-through screen on top with only the words and buttons, so the
 * video itself never changes hands. These say where everything is, all on the UI thread.
 */
/** The video's size: 0 at the top of the page, 1 the full screen. */
export const grown = makeMutable(0);
/** How far the page under it is out of the way: 1 off the bottom. Moves with `grown`, except in a drag to the right. */
export const pushed = makeMutable(0);
/** The page's scroll; below 0 while it bounces. */
export const scrollY = makeMutable(0);
/** The video in your hand, in a drag to the right. */
export const loose = { x: makeMutable(0), y: makeMutable(0), scale: makeMutable(1) };

export const GROW = 300;
/** How much of the screen's height the video takes at the top. */
export const TALL = 0.5;

export const growTo = (to: 0 | 1) => {
  'worklet';
  grown.set(withTiming(to, { duration: GROW }));
  pushed.set(withTiming(to, { duration: GROW }));
};
/** Everything where it starts. */
export const settle = () => {
  for (const value of [grown, pushed, loose.x, loose.y]) value.set(0);
  loose.scale.set(1);
  usePreview.setState({ open: false, settled: false });
};

/*
 * Where the video and the page are now. They take the values themselves: an animated style only
 * follows the ones it reads with its own hands.
 */
/** The video's size: a bounce (`y`, the page's scroll, below 0) stretches it too. `travel` is from the page's size to the full one. */
export const sizeAt = (travel: number, size: number, y: number) => {
  'worklet';
  return Math.min(1, Math.max(size, -y / travel));
};
/** How far the page is moved down, less what a bounce already gives. */
export const pushAt = (travel: number, push: number, y: number) => {
  'worklet';
  return Math.max(0, push * (travel + Math.max(0, y)) - Math.max(0, -y));
};
