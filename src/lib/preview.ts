import type { VideoPlayer } from 'expo-video';
import { makeMutable, withTiming } from 'react-native-reanimated';
import { create } from 'zustand';

import type { Recipe } from '@/data';

/**
 * The recipe being previewed before it's published: the create feature sets it, the player shows it.
 * `player` is the one already playing its video at the top of the new recipe.
 */
export const usePreview = create<{ recipe: Recipe | null; player: VideoPlayer | null }>(() => ({
  recipe: null,
  player: null,
}));

/**
 * How far the video at the top of a new recipe has grown into the preview: 0 at the top, 1 full
 * screen. The new-recipe screen draws the video at both ends; the preview is a see-through screen
 * on top of it with only the words and buttons, so the video itself never changes hands.
 */
export const grown = makeMutable(0);
export const GROW = 300;
export const growTo = (to: 0 | 1) => {
  'worklet';
  grown.set(withTiming(to, { duration: GROW }));
};
/** How much of the screen's height the video takes at the top. */
export const TALL = 0.5;
