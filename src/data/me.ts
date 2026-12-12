import { create } from 'zustand';

import { ME } from './sample';
import type { Recipe } from './types';

/**
 * The person using the app: who they are and what they've liked, saved, followed and subscribed
 * to. Local until auth and the backend exist; every screen reads the same store, so a like on
 * Home shows on the recipe and in Saves.
 */
type MeState = {
  signedIn: boolean;
  name: string;
  liked: string[];
  saved: string[];
  following: string[];
  /** Creator ids. */
  subscriptions: string[];
  /** Sample only: payouts are set up in the backend later. */
  payoutsReady: boolean;
};

type MeActions = {
  toggle: (list: 'liked' | 'saved' | 'following', id: string) => void;
  subscribe: (creatorId: string) => void;
  unsubscribe: (creatorId: string) => void;
  signIn: (name: string) => void;
  signOut: () => void;
  setPayoutsReady: () => void;
};

const flip = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];

export const useMe = create<MeState & MeActions>()((set) => ({
  signedIn: true,
  name: 'You',
  liked: [],
  saved: [],
  following: [],
  subscriptions: [],
  payoutsReady: false,
  toggle: (list, id) => set((me) => ({ [list]: flip(me[list], id) })),
  subscribe: (id) =>
    set((me) => ({
      subscriptions: me.subscriptions.includes(id) ? me.subscriptions : [...me.subscriptions, id],
      following: me.following.includes(id) ? me.following : [id, ...me.following],
    })),
  unsubscribe: (id) => set((me) => ({ subscriptions: me.subscriptions.filter((x) => x !== id) })),
  signIn: (name) => set({ signedIn: true, name: name.trim() || 'You' }),
  signOut: () => set({ signedIn: false, liked: [], saved: [], following: [], subscriptions: [] }),
  setPayoutsReady: () => set({ payoutsReady: true }),
}));

/** Free recipes, your own, and recipes by creators you subscribe to play in full. */
export const canWatch = (recipe: Recipe, subscriptions: string[]) =>
  recipe.access === 'free' ||
  recipe.creator.id === ME.id ||
  subscriptions.includes(recipe.creator.id);
