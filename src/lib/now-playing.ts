import { create } from 'zustand';

/**
 * The recipe on screen in the full-screen player, so swiping left opens the right creator as you
 * swipe up through the feed. `startAt` carries where a feed card's video had got to, so the full
 * player carries on from the same moment.
 */
export const useNowPlaying = create<{
  creatorId: string | null;
  setCreator: (id: string) => void;
  startAt: { recipeId: string; time: number } | null;
  setStartAt: (recipeId: string, time: number) => void;
}>((set) => ({
  creatorId: null,
  setCreator: (creatorId) => set({ creatorId }),
  startAt: null,
  setStartAt: (recipeId, time) => set({ startAt: { recipeId, time } }),
}));
