import { create } from 'zustand';

/**
 * The recipe on screen in the full-screen player, so the page beside it (the creator's) follows
 * as you swipe up through the feed.
 */
export const useNowPlaying = create<{
  creatorId: string | null;
  setCreator: (id: string) => void;
}>((set) => ({
  creatorId: null,
  setCreator: (creatorId) => set({ creatorId }),
}));
