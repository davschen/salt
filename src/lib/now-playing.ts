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
  /** The chapter bar is being dragged: the feed's own swipes wait. */
  scrubbing: boolean;
  /** The video is being held: only it shows. */
  holding: boolean;
  startAt: { recipeId: string; time: number; player?: VideoPlayer } | null;
  setStartAt: (recipeId: string, time: number, player?: VideoPlayer) => void;
}>((set) => ({
  creatorId: null,
  setCreator: (creatorId) => set({ creatorId }),
  scrubbing: false,
  holding: false,
  startAt: null,
  setStartAt: (recipeId, time, player) => set({ startAt: { recipeId, time, player } }),
}));
