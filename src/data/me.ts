import { create } from 'zustand';

import { db, live } from './backend';
import { queryClient } from './cache';
import { ME } from './sample';
import type { Recipe } from './types';

/**
 * The person using the app: who they are and what they've liked, saved, followed and subscribed
 * to. Every screen reads this one store, so a like on Home shows on the recipe and in Saves.
 * Changes show at once; when live, they're written to Supabase and undone if that fails.
 */
type Lists = 'liked' | 'saved' | 'following';
type MeState = {
  id: string;
  signedIn: boolean;
  name: string;
  liked: string[];
  saved: string[];
  following: string[];
  /** Creator ids. */
  subscriptions: string[];
  /** Until Stripe Connect: payouts are set up per session. */
  payoutsReady: boolean;
};

type MeActions = {
  toggle: (list: Lists, id: string) => void;
  subscribe: (creatorId: string, plan?: 'month' | 'year') => Promise<void>;
  unsubscribe: (creatorId: string) => Promise<void>;
  /** Emails a sign-in code. The name is used only when the account is new. */
  sendCode: (email: string, name: string) => Promise<void>;
  verifyCode: (email: string, code: string, name: string) => Promise<void>;
  signOut: () => Promise<void>;
  setPayoutsReady: () => void;
};

const flip = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];

const TABLES = {
  liked: { table: 'likes', key: 'recipe_id', owner: 'user_id' },
  saved: { table: 'saves', key: 'recipe_id', owner: 'user_id' },
  following: { table: 'follows', key: 'creator_id', owner: 'follower_id' },
} as const;

const signedOut = { signedIn: false, liked: [], saved: [], following: [], subscriptions: [] };

/** Subscribing goes through the server (pretend checkout until Stripe). */
async function checkout(method: 'POST' | 'DELETE', body: object) {
  const { error } = await db().functions.invoke('subscribe', { method, body });
  if (error) throw error;
}

export const useMe = create<MeState & MeActions>()((set, get) => ({
  id: live ? '' : ME.id,
  signedIn: !live,
  name: live ? '' : 'You',
  liked: [],
  saved: [],
  following: [],
  subscriptions: [],
  payoutsReady: false,
  toggle: (list, id) => {
    const before = get()[list];
    set({ [list]: flip(before, id) });
    if (!live) return;
    const t = TABLES[list];
    const row = { [t.key]: id, [t.owner]: get().id };
    const write = before.includes(id)
      ? db().from(t.table).delete().match(row)
      : db().from(t.table).insert(row);
    void write.then(({ error }) => error && set({ [list]: before }));
  },
  subscribe: async (id, plan = 'month') => {
    const { subscriptions, following } = get();
    set({
      subscriptions: subscriptions.includes(id) ? subscriptions : [...subscriptions, id],
      following: following.includes(id) ? following : [id, ...following],
    });
    if (!live) return;
    try {
      await checkout('POST', { creatorId: id, plan });
      // Paid steps now come back from the database.
      void queryClient.invalidateQueries();
    } catch (e) {
      set({ subscriptions, following });
      throw e;
    }
  },
  unsubscribe: async (id) => {
    const { subscriptions } = get();
    set({ subscriptions: subscriptions.filter((x) => x !== id) });
    if (!live) return;
    try {
      await checkout('DELETE', { creatorId: id });
    } catch (e) {
      set({ subscriptions });
      throw e;
    }
  },
  sendCode: async (email, name) => {
    if (!live) return;
    const { error } = await db().auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true, data: { name: name.trim() } },
    });
    if (error) throw error;
  },
  verifyCode: async (email, code, name) => {
    if (!live) return set({ signedIn: true, name: name.trim() || 'You' });
    const { error } = await db().auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'email',
    });
    if (error) throw error;
    // The session listener (session.ts) loads the rest.
  },
  signOut: async () => {
    set(signedOut);
    if (live) await db().auth.signOut();
  },
  setPayoutsReady: () => set({ payoutsReady: true }),
}));

/** Loads who you are and your lists after sign-in; clears them after sign-out. */
export async function loadMe(userId: string | null) {
  if (!userId) return useMe.setState({ ...signedOut, id: '', name: '' });
  const ids = async (table: string, key: string, owner: string) =>
    ((
      await db().from(table).select(key).eq(owner, userId).order('created_at', { ascending: false })
    ).data ?? []) as unknown as Record<string, string>[];
  const [profile, liked, saved, following, subscriptions] = await Promise.all([
    db().from('profiles').select('name').eq('id', userId).maybeSingle(),
    ids('likes', 'recipe_id', 'user_id'),
    ids('saves', 'recipe_id', 'user_id'),
    ids('follows', 'creator_id', 'follower_id'),
    db().from('subscriptions').select('creator_id').eq('fan_id', userId),
  ]);
  useMe.setState({
    id: userId,
    signedIn: true,
    name: (profile.data as { name: string } | null)?.name ?? '',
    liked: liked.map((r) => r.recipe_id),
    saved: saved.map((r) => r.recipe_id),
    following: following.map((r) => r.creator_id),
    subscriptions: ((subscriptions.data ?? []) as { creator_id: string }[]).map(
      (r) => r.creator_id,
    ),
  });
}

/** Free recipes, your own, and recipes by creators you subscribe to play in full. */
export const canWatch = (recipe: Recipe, me: { id: string; subscriptions: string[] }) =>
  recipe.access === 'free' ||
  recipe.creator.id === me.id ||
  me.subscriptions.includes(recipe.creator.id);
