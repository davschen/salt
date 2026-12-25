import type { VideoPlayer } from 'expo-video';
import { create } from 'zustand';

/** A comment to point out, and its step: the video stands still there, with that step's comments up. */
export type About = { point?: string; step?: { number: number; moment: number } };
type StartAt = { recipeId: string; time: number; player?: VideoPlayer; about?: About };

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
  startAt: StartAt | null;
  setStartAt: (recipeId: string, time: number, player?: VideoPlayer) => void;
  /** Opened for its comments. */
  setTalkAt: (recipeId: string, about: About) => void;
}>((set) => ({
  creatorId: null,
  setCreator: (creatorId) => set({ creatorId }),
  scrubbing: false,
  holding: false,
  startAt: null,
  setStartAt: (recipeId, time, player) => set({ startAt: { recipeId, time, player } }),
  setTalkAt: (recipeId, about) =>
    set({ startAt: { recipeId, time: about.step?.moment ?? 0, about } }),
}));
