import type { VideoPlayer } from 'expo-video';
import { create } from 'zustand';

/**
 * The recipe on screen in the full-screen player, so swiping left opens the right creator as you
 * swipe up through the feed. `startAt` carries a feed card's video over to the full player: its
 * player itself (already loaded and playing, so nothing restarts) and where it had got to.
 */
export const useNowPlaying = create<{
  creatorId: string | null;
  setCreator: (id: string) => void;
  startAt: { recipeId: string; time: number; player?: VideoPlayer } | null;
  setStartAt: (recipeId: string, time: number, player?: VideoPlayer) => void;
}>((set) => ({
  creatorId: null,
  setCreator: (creatorId) => set({ creatorId }),
  startAt: null,
  setStartAt: (recipeId, time, player) => set({ startAt: { recipeId, time, player } }),
}));
