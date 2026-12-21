import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { create } from 'zustand';

import { db, live } from './backend';
import { forgetCache, queryClient } from './cache';
import { ME, sampleCalendar } from './sample';
import type { CalendarEntry, Meal, Recipe } from './types';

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
  /** Cancelled subscriptions that still run until the date (creator id → ISO date). */
  ending: Record<string, string>;
  /** Your Saves folders, oldest first; each holds saved recipe ids, newest first. */
  folders: Folder[];
  /** Stripe can pay you out, so you can publish paid recipes. */
  payoutsReady: boolean;
  /** Your meal calendar: recipes on days, and in Anytime (no day). */
  calendar: CalendarEntry[];
};

export type Folder = { id: string; name: string; recipes: string[] };

type MeActions = {
  toggle: (list: Lists, id: string) => void;
  subscribe: (creatorId: string, plan?: 'month' | 'year') => Promise<void>;
  unsubscribe: (creatorId: string) => Promise<void>;
  /** Emails a sign-in code. The name is used only when the account is new. */
  sendCode: (email: string, name: string) => Promise<void>;
  verifyCode: (email: string, code: string, name: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Opens Stripe's onboarding (sample: done at once); resolves with whether payouts are ready. */
  setUpPayouts: () => Promise<boolean>;
  /** Makes a folder and resolves with its id. */
  createFolder: (name: string) => Promise<string>;
  /** Puts a recipe in a folder or takes it out. Adding also saves it (folders hold saves). */
  toggleInFolder: (folderId: string, recipeId: string) => void;
  /** Deletes a folder; its recipes stay saved in All. */
  deleteFolder: (folderId: string) => void;
  /** Renames one of your collections; rejects (and puts the old name back) if it can't. */
  renameFolder: (folderId: string, name: string) => Promise<void>;
  /**
   * Puts a recipe on your calendar in Anytime and resolves with the entry's id. Shows at once;
   * rejects (and takes it off again) if it can't be saved.
   */
  addToCalendar: (recipeId: string) => Promise<string>;
  /** Moves an entry to a day (null: back to Anytime) or another meal. */
  planEntry: (id: string, change: { day?: string | null; meal?: Meal }) => void;
  /** Takes an entry off your calendar. */
  removeEntry: (id: string) => void;
  /** Changes your name and bio. */
  updateProfile: (name: string, bio: string) => Promise<void>;
  /** Uploads a picked image as your profile picture (square, from the photo picker). */
  setPhoto: (uri: string, type?: string) => Promise<void>;
  /**
   * Deletes your account for good: ends your subscriptions and your subscribers', removes your
   * recipes and videos, then signs you out.
   */
  deleteAccount: () => Promise<void>;
};

const flip = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];

const TABLES = {
  liked: { table: 'likes', key: 'recipe_id', owner: 'user_id' },
  saved: { table: 'saves', key: 'recipe_id', owner: 'user_id' },
  following: { table: 'follows', key: 'creator_id', owner: 'follower_id' },
} as const;

const signedOut = {
  signedIn: false,
  liked: [],
  saved: [],
  following: [],
  subscriptions: [],
  ending: {},
  folders: [],
  payoutsReady: false,
  calendar: [],
};

/** Entries just added, still being saved: their real id, once it comes back. */
const saving = new Map<string, Promise<string>>();
const realId = async (id: string) => (saving.has(id) ? await saving.get(id)! : id);

async function call<T>(fn: string, method: 'GET' | 'POST' | 'DELETE', body?: object) {
  const { data, error } = await db().functions.invoke<T>(fn, { method, body });
  if (error) throw error;
  return data as T;
}

/** Opens a Stripe page; resolves when the person comes back to the app (or closes it). */
async function openStripe(url: string) {
  await WebBrowser.openAuthSessionAsync(url, Linking.createURL('back'));
}

/** Stripe confirms payment to our server a moment after checkout; wait for it, briefly. */
async function waitForAccess(creatorId: string) {
  for (let i = 0; i < 8; i++) {
    await loadMe(useMe.getState().id);
    if (useMe.getState().subscriptions.includes(creatorId)) return;
    await new Promise((r) => setTimeout(r, 1500));
  }
}

export const useMe = create<MeState & MeActions>()((set, get) => ({
  id: live ? '' : ME.id,
  signedIn: !live,
  name: live ? '' : 'You',
  liked: [],
  saved: [],
  following: [],
  subscriptions: [],
  ending: {},
  folders: [],
  payoutsReady: false,
  calendar: live ? [] : sampleCalendar(),
  toggle: (list, id) => {
    const before = get()[list];
    set({ [list]: flip(before, id) });
    // Unsaving takes the recipe out of every folder (the database does the same).
    const folders = get().folders;
    if (list === 'saved' && before.includes(id)) {
      set({ folders: folders.map((f) => ({ ...f, recipes: f.recipes.filter((r) => r !== id) })) });
    }
    if (!live) return;
    const t = TABLES[list];
    const row = { [t.key]: id, [t.owner]: get().id };
    const write = before.includes(id)
      ? db().from(t.table).delete().match(row)
      : db().from(t.table).insert(row);
    void write.then(({ error }) => error && set({ [list]: before, folders }));
  },
  addToCalendar: async (recipeId) => {
    const temp = `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const entry: CalendarEntry = {
      id: temp,
      recipeId,
      day: null,
      meal: 'dinner',
      createdAt: new Date().toISOString(),
    };
    set({ calendar: [...get().calendar, entry] });
    if (!live) return temp;
    const write = (async () => {
      const { data, error } = await db()
        .from('calendar_entries')
        .insert({ owner_id: get().id, recipe_id: recipeId })
        .select('id')
        .single();
      if (error) throw error;
      return (data as { id: string }).id;
    })();
    saving.set(temp, write);
    try {
      const id = await write;
      // Swap in the real id, keeping any day or meal chosen meanwhile (planEntry waits for it).
      set({ calendar: get().calendar.map((e) => (e.id === temp ? { ...e, id } : e)) });
      return id;
    } catch (e) {
      set({ calendar: get().calendar.filter((x) => x.id !== temp) });
      throw e;
    } finally {
      saving.delete(temp);
    }
  },
  planEntry: (id, change) => {
    const before = get().calendar;
    set({ calendar: before.map((e) => (e.id === id ? { ...e, ...change } : e)) });
    if (!live) return;
    void (async () => {
      try {
        const real = await realId(id);
        const { error } = await db().from('calendar_entries').update(change).eq('id', real);
        if (error) throw error;
      } catch {
        set({
          calendar: get().calendar.map((e) =>
            e.id === id ? (before.find((b) => b.id === id) ?? e) : e,
          ),
        });
      }
    })();
  },
  removeEntry: (id) => {
    const before = get().calendar;
    set({ calendar: before.filter((e) => e.id !== id) });
    if (!live) return;
    void (async () => {
      try {
        const real = await realId(id);
        const { error } = await db().from('calendar_entries').delete().eq('id', real);
        if (error) throw error;
      } catch {
        set({ calendar: before });
      }
    })();
  },
  createFolder: async (name) => {
    const clean = name.trim().slice(0, 40);
    if (!live) {
      const id = `f-${Date.now()}`;
      set({ folders: [...get().folders, { id, name: clean, recipes: [] }] });
      return id;
    }
    const { data, error } = await db()
      .from('folders')
      .insert({ owner_id: get().id, name: clean })
      .select('id')
      .single();
    if (error) throw error;
    const id = (data as { id: string }).id;
    set({ folders: [...get().folders, { id, name: clean, recipes: [] }] });
    return id;
  },
  toggleInFolder: (folderId, recipeId) => {
    const { folders, saved } = get();
    const folder = folders.find((f) => f.id === folderId);
    if (!folder) return;
    const inside = folder.recipes.includes(recipeId);
    set({
      folders: folders.map((f) =>
        f.id === folderId ? { ...f, recipes: flip(f.recipes, recipeId) } : f,
      ),
    });
    if (!inside && !saved.includes(recipeId)) get().toggle('saved', recipeId);
    if (!live) return;
    const row = { folder_id: folderId, recipe_id: recipeId };
    const write = inside
      ? db().from('folder_items').delete().match(row)
      : db().from('folder_items').insert(row);
    void write.then(({ error }) => error && set({ folders }));
  },
  deleteFolder: (folderId) => {
    const folders = get().folders;
    set({ folders: folders.filter((f) => f.id !== folderId) });
    if (!live) return;
    void db()
      .from('folders')
      .delete()
      .eq('id', folderId)
      .then(({ error }) => error && set({ folders }));
  },
  renameFolder: async (folderId, name) => {
    const folders = get().folders;
    const trimmed = name.trim();
    set({ folders: folders.map((f) => (f.id === folderId ? { ...f, name: trimmed } : f)) });
    if (!live) return;
    const { error } = await db().from('folders').update({ name: trimmed }).eq('id', folderId);
    if (error) {
      set({ folders });
      throw error;
    }
  },
  subscribe: async (id, plan = 'month') => {
    if (live) {
      // Stripe Checkout in the browser, or (no Stripe key on the server) a free sample at once.
      const { url } = await call<{ url?: string }>('subscribe', 'POST', {
        creatorId: id,
        plan,
        returnUrl: Linking.createURL('back'),
      });
      if (url) await openStripe(url);
      await waitForAccess(id);
      // Paid steps now come back from the database.
      void queryClient.invalidateQueries();
      if (!get().subscriptions.includes(id)) throw new Error('Not subscribed');
      return;
    }
    const { subscriptions, following } = get();
    set({
      subscriptions: subscriptions.includes(id) ? subscriptions : [...subscriptions, id],
      following: following.includes(id) ? following : [id, ...following],
    });
  },
  unsubscribe: async (id) => {
    if (live) {
      // With Stripe the subscription runs to the end of what's paid; samples end at once.
      await call('subscribe', 'DELETE', { creatorId: id });
      await loadMe(get().id);
      void queryClient.invalidateQueries();
      return;
    }
    set({ subscriptions: get().subscriptions.filter((x) => x !== id) });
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
    if (live) {
      await forgetCache();
      await db().auth.signOut();
    }
  },
  updateProfile: async (name, bio) => {
    const clean = { name: name.trim().slice(0, 60), bio: bio.trim().slice(0, 300) };
    if (live) {
      const { error } = await db().from('profiles').update(clean).eq('id', get().id);
      if (error) throw error;
    }
    set({ name: clean.name });
    queryClient.setQueryData(['creator', get().id], (c: object | undefined) =>
      c ? { ...c, ...clean } : c,
    );
    if (live) void queryClient.invalidateQueries();
  },
  setPhoto: async (uri, type = 'image/jpeg') => {
    let photo = uri;
    if (live) {
      // Your own folder in the public avatars bucket; a new name each time, so no stale cache.
      const ext = type.split('/')[1] ?? 'jpg';
      const path = `${get().id}/${Date.now()}.${ext}`;
      const body = await (await fetch(uri)).arrayBuffer();
      const up = await db().storage.from('avatars').upload(path, body, { contentType: type });
      if (up.error) throw up.error;
      photo = db().storage.from('avatars').getPublicUrl(path).data.publicUrl;
      const { error } = await db().from('profiles').update({ photo_url: photo }).eq('id', get().id);
      if (error) throw error;
    }
    queryClient.setQueryData(['creator', get().id], (c: object | undefined) =>
      c ? { ...c, photo } : c,
    );
    if (live) void queryClient.invalidateQueries();
  },
  deleteAccount: async () => {
    if (live) await call('account', 'DELETE');
    await get().signOut();
    void queryClient.invalidateQueries();
  },
  setUpPayouts: async () => {
    if (!live) {
      set({ payoutsReady: true });
      return true;
    }
    const { ready, url } = await call<{ ready: boolean; url?: string }>('payouts', 'POST', {
      returnUrl: Linking.createURL('back'),
    });
    if (url) await openStripe(url);
    const done = ready || (await call<{ ready: boolean }>('payouts', 'GET')).ready;
    set({ payoutsReady: done });
    return done;
  },
}));

/** Loads who you are and your lists after sign-in; clears them after sign-out. */
export async function loadMe(userId: string | null) {
  if (!userId) return useMe.setState({ ...signedOut, id: '', name: '' });
  const ids = async (table: string, key: string, owner: string) =>
    ((
      await db().from(table).select(key).eq(owner, userId).order('created_at', { ascending: false })
    ).data ?? []) as unknown as Record<string, string>[];
  const [profile, liked, saved, following, subscriptions, folders, calendar] = await Promise.all([
    db().from('profiles').select('name,payouts_ready').eq('id', userId).maybeSingle(),
    ids('likes', 'recipe_id', 'user_id'),
    ids('saves', 'recipe_id', 'user_id'),
    ids('follows', 'creator_id', 'follower_id'),
    db()
      .from('subscriptions')
      .select('creator_id,cancel_at_period_end,current_period_end')
      .eq('fan_id', userId),
    db()
      .from('folders')
      .select('id,name,folder_items(recipe_id,created_at)')
      .eq('owner_id', userId)
      .order('created_at'),
    db()
      .from('calendar_entries')
      .select('id,recipe_id,day,meal,created_at')
      .eq('owner_id', userId)
      .order('created_at'),
  ]);
  const entries = (calendar.data ?? []) as {
    id: string;
    recipe_id: string;
    day: string | null;
    meal: Meal;
    created_at: string;
  }[];
  const folderRows = (folders.data ?? []) as {
    id: string;
    name: string;
    folder_items: { recipe_id: string; created_at: string }[];
  }[];
  const me = profile.data as { name: string; payouts_ready: boolean } | null;
  const subs = (subscriptions.data ?? []) as {
    creator_id: string;
    cancel_at_period_end?: boolean;
    current_period_end?: string | null;
  }[];
  useMe.setState({
    id: userId,
    signedIn: true,
    name: me?.name ?? '',
    payoutsReady: me?.payouts_ready ?? false,
    liked: liked.map((r) => r.recipe_id),
    saved: saved.map((r) => r.recipe_id),
    following: following.map((r) => r.creator_id),
    subscriptions: subs.map((r) => r.creator_id),
    ending: Object.fromEntries(
      subs
        .filter((r) => r.cancel_at_period_end && r.current_period_end)
        .map((r) => [r.creator_id, r.current_period_end as string]),
    ),
    calendar: entries.map((e) => ({
      id: e.id,
      recipeId: e.recipe_id,
      day: e.day,
      meal: e.meal,
      createdAt: e.created_at,
    })),
    folders: folderRows.map((f) => ({
      id: f.id,
      name: f.name,
      recipes: [...f.folder_items]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((i) => i.recipe_id),
    })),
  });
}

/** Free recipes, your own, and recipes by creators you subscribe to play in full. */
export const canWatch = (recipe: Recipe, me: { id: string; subscriptions: string[] }) =>
  recipe.access === 'free' ||
  recipe.creator.id === me.id ||
  me.subscriptions.includes(recipe.creator.id);
