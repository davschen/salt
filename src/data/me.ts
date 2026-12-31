import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { create } from 'zustand';

import { db, live } from './backend';
import { Closed } from './limit';
import { forgetCache, queryClient } from './cache';
import { errorText, logEvent } from './log';
import { ME, sampleCalendar } from './sample';
import type { CalendarEntry, Meal, NewsKind, Recipe } from './types';

/**
 * The person using the app: who they are, what they've liked, followed and subscribed to, and
 * their meal calendar. Every screen reads this one store, so a like on Home shows on the recipe.
 * Changes show at once; when live, they're written to Supabase and undone if that fails.
 */
type Lists = 'liked' | 'following';
type MeState = {
  id: string;
  signedIn: boolean;
  name: string;
  /** They've given a name. False only for somebody new, who's "New cook" to everyone until then. */
  named: boolean;
  /** Your address on the web, after cookwithsalt.com/. '' before your first recipe. */
  link: string;
  liked: string[];
  following: string[];
  /** Creator ids. */
  subscriptions: string[];
  /** Creators you've just paid for, and since when: Stripe's word hasn't reached the server yet. */
  paying: Record<string, number>;
  /** Creators you've ever subscribed to (their free trial is used up). */
  subscribedBefore: string[];
  /**
   * Creators whose paid recipes you can open through their Substack import (90-day bridge):
   * creator id → when it ends (ISO). Not a subscription: no subscriber look, no billing.
   */
  linked: Record<string, string>;
  /** Creators whose new-recipe emails you turned off. */
  emailsOff: string[];
  /** New-recipe emails from a creator you subscribe to, on or off. */
  setRecipeEmails: (creatorId: string, on: boolean) => Promise<void>;
  /** Cancelled subscriptions that still run until the date (creator id → ISO date). */
  ending: Record<string, string>;
  /** Creators (ids) whose last payment your card didn't go through for. You keep their recipes while Stripe tries again. */
  declined: string[];
  /** Of those, the creators you never paid: the card was declined when the free trial ended. Their paid recipes are locked until one goes through. */
  unpaid: string[];
  /** Stripe can pay you out, so you can publish paid recipes. */
  payoutsReady: boolean;
  /** What Stripe still needs ("a bank account"), as `checkPayouts` last heard; none while Stripe checks. */
  payoutsMissing: string[];
  /** The day of your next payout ("2027-01-01"; always a 1st), as `checkPayouts` last heard. Null: none coming. */
  nextPayout: string | null;
  /** You asked to delete your account, and it happens then (ISO): people still have what they paid you for. Null: no. */
  leavingOn: string | null;
  /** You said yes to an AI company reading your videos. Until then the server refuses (`AskFirst`). */
  aiYes: boolean;
  /** You run salt: you see what's reported. The database decides, not the app. */
  owner: boolean;
  /** Salt suspended your account: nobody sees what you posted, and you can't post. */
  suspended: boolean;
  /** People you've blocked, newest first: neither of you sees the other. */
  blocked: { id: string; name: string }[];
  /** Kinds of news you turned off: not listed, not sent. */
  newsOff: NewsKind[];
  /** People whose news you turned off. */
  quiet: string[];
  /** Your meal calendar: recipes on days, and in Anytime (no day). */
  calendar: CalendarEntry[];
  /** It has been read: until then, empty might be wrong. */
  calendarRead: boolean;
};

export type LinkProblem = 'letters' | 'taken' | 'kept' | 'often' | 'none';

type MeActions = {
  toggle: (list: Lists, id: string) => void;
  /** `recipeId`: the recipe they came from, for its creator to know. */
  /**
   * Stripe's page, then waits until you're in; false if you closed it without paying. Once you've paid, `paying` has
   * it meanwhile.
   */
  subscribe: (creatorId: string, recipeId?: string) => Promise<boolean>;
  unsubscribe: (creatorId: string) => Promise<void>;
  /** Opens Stripe's page to change the card. What was declined is paid with the new one at once. (Sample: done at once.) */
  changeCard: (creatorId?: string) => Promise<void>;
  /**
   * Hides you from each other everywhere, and cancels what either of you pays the other, at once
   * and without a refund. Throws, with nothing blocked, if that fails.
   */
  block: (person: { id: string; name: string }) => Promise<void>;
  /** Brings them back; not a subscription that ended with the block. */
  unblock: (id: string) => Promise<void>;
  /** News of a kind, or about one person, on or off. */
  setNews: (kind: NewsKind, on: boolean) => Promise<void>;
  setQuiet: (creatorId: string, on: boolean) => Promise<void>;
  /** How long the code is that was sent last. */
  codeLength: number;
  /** Emails a sign-in code: to a new account if there's none. The name comes after it. */
  sendCode: (email: string) => Promise<void>;
  verifyCode: (email: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Keeps that they said yes to it. Throws, with nothing kept, if it can't be saved: then nothing may be sent. */
  sayAIYes: () => Promise<void>;
  /** Opens Stripe's own page to set them up (sample: done at once); resolves when they're back. `checkPayouts` says how it went. */
  setUpPayouts: () => Promise<void>;
  /** Asks Stripe again whether payouts work, opening nothing. */
  checkPayouts: () => Promise<boolean>;
  /**
   * Puts a recipe on your calendar in Anytime and returns the entry's id. Shows at once; if it
   * can't be saved it comes off again.
   */
  addToCalendar: (recipeId: string) => string;
  /** Moves an entry to a day (null: back to Anytime) or another meal. */
  planEntry: (
    id: string,
    change: { day?: string | null; meal?: Meal } & Pick<CalendarEntry, 'readyAt' | 'begins'>,
  ) => void;
  /** Takes an entry off your calendar. */
  removeEntry: (id: string) => void;
  /**
   * Your creator settings: subscription price (whole dollars, 1 to 100), free trial (0, 7 or 14
   * days), and whether publishing emails your subscribers by default.
   */
  setSettings: (change: {
    price?: number;
    trialDays?: number;
    emailOnPublish?: boolean;
  }) => Promise<void>;
  /** Changes your name and bio. */
  updateProfile: (name: string, bio: string) => Promise<void>;
  /** Your link as it is now: you get one with your first recipe. */
  readLink: () => Promise<string>;
  /**
   * Changes it; the old one keeps leading to you. Says what's wrong, if anything: `letters` (2 to 30 of a to z,
   * digits and single hyphens), `taken`, `kept` (salt needs that word), `often` (ten at most), `none` (no recipe yet).
   */
  changeLink: (wanted: string) => Promise<LinkProblem | null>;
  /** Uploads a picked image as your profile picture (square, from the photo picker). */
  setPhoto: (uri: string, type?: string) => Promise<void>;
  /**
   * Deletes your account for good: ends your subscriptions and your subscribers', removes your
   * recipes and videos, then signs you out. When people pay you it waits for the end of their month: it answers with
   * that day (ISO, also in `leavingOn`), and you stay signed in.
   */
  deleteAccount: () => Promise<string | null>;
  /** What deleting would mean, to say before they confirm: how many people pay you, and the day (null: at once). */
  askLeaving: () => Promise<{ subscribers: number; on: string | null }>;
  /** Takes it back, up to that day. Your subscribers' renewals go on, but for those who cancelled themselves. */
  stay: () => Promise<void>;
};

const flip = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];

const TABLES = {
  liked: { table: 'likes', key: 'recipe_id', owner: 'user_id' },
  following: { table: 'follows', key: 'creator_id', owner: 'follower_id' },
} as const;

const signedOut = {
  signedIn: false,
  named: true,
  link: '',
  liked: [],
  following: [],
  subscriptions: [],
  paying: {},
  subscribedBefore: [],
  emailsOff: [],
  linked: {},
  ending: {},
  declined: [],
  unpaid: [],
  payoutsReady: false,
  payoutsMissing: [],
  nextPayout: null,
  leavingOn: null,
  aiYes: false,
  owner: false,
  suspended: false,
  blocked: [],
  newsOff: [],
  quiet: [],
  calendar: [],
  calendarRead: false,
};

/** Entries added in this session keep the id they were shown with; this maps it to the database's. */
const serverIds = new Map<string, Promise<string>>();
const realId = async (id: string) => (serverIds.has(id) ? await serverIds.get(id)! : id);

async function call<T>(fn: string, method: 'GET' | 'POST' | 'DELETE', body?: object) {
  const { data, error } = await db().functions.invoke<T>(fn, { method, body });
  if (error?.context?.status === 423) throw new Closed();
  if (error) throw error;
  return data as T;
}

/** Opens a Stripe page; resolves when the person comes back to the app (or closes it). */
async function openStripe(url: string) {
  const back = await WebBrowser.openAuthSessionAsync(url, Linking.createURL('back'));
  /** The server's word for "it went through", on the address that brings them back. */
  return back.type === 'success' && /[?&]paid=1\b/.test(back.url);
}

/** Stripe confirms a payment to our server a moment after checkout: looks until you're in, or gives up. */
async function waitForAccess(creatorId: string, looks: number) {
  const { id } = useMe.getState();
  for (let i = 0; i < looks && useMe.getState().id === id; i++) {
    if (i) await new Promise((r) => setTimeout(r, i < 20 ? 1500 : 5000));
    // A lost connection: it's asked again.
    await loadMe(id).catch(() => undefined);
    if (useMe.getState().subscriptions.includes(creatorId)) return true;
  }
  return false;
}
/** Closed without paying, as far as the phone knows. */
const A_LOOK = 3;
/** Five minutes. */
const PAID = 75;

/** Where this phone's push token is kept, to forget it at sign-out. */
export const PUSH_TOKEN = 'salt.push-token';
/** No more notifications here. Never throws or holds up signing out. */
async function forgetPhone() {
  try {
    const token = await AsyncStorage.getItem(PUSH_TOKEN);
    if (!token) return;
    await AsyncStorage.removeItem(PUSH_TOKEN);
    const late = new Promise((next) => setTimeout(next, 3000));
    await Promise.race([db().rpc('forget_push_token', { token }), late]);
  } catch {
    // The next person to sign in here takes the phone over anyway.
  }
}

/** Writes a preference: a row there means it's turned off. */
async function turn(table: 'news_off' | 'news_quiet', row: object, on: boolean) {
  const { error } = await (on
    ? db().from(table).delete().match(row)
    : db().from(table).upsert(row, { ignoreDuplicates: true }));
  if (error) throw error;
}

type Answered = { token?: string; digits?: number };
/** Asks our own way in (functions/code) for a code, or what a code is good for. `code` says `rate_limit` when it's too soon. */
async function signIn(body: { email: string; code?: string }): Promise<Answered | null> {
  const { data, error } = await db().functions.invoke<Answered>('code', { body });
  if (!error) return data;
  const answer = (error as { context?: Response }).context;
  if (!answer?.status) throw new Error('Network request failed');
  const { error: said } = await answer.json().catch(() => ({}));
  throw Object.assign(new Error(said ?? `code ${answer.status}`), {
    status: answer.status,
    ...(answer.status === 429 && { code: 'over_email_send_rate_limit' }),
  });
}

export const useMe = create<MeState & MeActions>()((set, get) => ({
  id: live ? '' : ME.id,
  signedIn: !live,
  name: live ? '' : 'You',
  named: true,
  link: '',
  liked: [],
  following: [],
  subscriptions: [],
  paying: {},
  subscribedBefore: [],
  emailsOff: [],
  linked: {},
  ending: {},
  declined: [],
  unpaid: [],
  payoutsReady: false,
  payoutsMissing: [],
  nextPayout: null,
  leavingOn: null,
  aiYes: false,
  owner: !live,
  suspended: false,
  blocked: [],
  newsOff: [],
  codeLength: 6,
  quiet: [],
  calendar: live ? [] : sampleCalendar(),
  calendarRead: !live,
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
  addToCalendar: (recipeId) => {
    const id = `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const entry: CalendarEntry = {
      id,
      recipeId,
      day: null,
      meal: 'dinner',
      createdAt: new Date().toISOString(),
    };
    set({ calendar: [...get().calendar, entry] });
    if (!live) return id;
    // The screen keeps this id; writes use the database's once it's back (see realId).
    const write = (async () => {
      const { data, error } = await db()
        .from('calendar_entries')
        .insert({ owner_id: get().id, recipe_id: recipeId })
        .select('id')
        .single();
      if (error) throw error;
      return (data as { id: string }).id;
    })();
    serverIds.set(id, write);
    write.catch((e: unknown) => {
      serverIds.delete(id);
      set({ calendar: get().calendar.filter((x) => x.id !== id) });
      logEvent('error', 'calendar', `add failed: ${errorText(e)}`);
    });
    return id;
  },
  planEntry: (id, { readyAt = null, ...change }) => {
    const before = get().calendar;
    set({ calendar: before.map((e) => (e.id === id ? { ...e, ...change, readyAt } : e)) });
    if (!live) return;
    void (async () => {
      try {
        const real = await realId(id);
        const { error } = await db()
          .from('calendar_entries')
          .update({ ...change, ready_at: readyAt })
          .eq('id', real);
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
  subscribe: async (id, recipeId) => {
    if (live) {
      let paid = true;
      try {
        // Stripe Checkout in the browser. No address: you're in already.
        const { url } = await call<{ url?: string }>('subscribe', 'POST', {
          ...{ creatorId: id, plan: 'month', returnUrl: Linking.createURL('back') },
          ...(recipeId && { recipeId }),
        });
        if (url) paid = await openStripe(url);
      } catch (e) {
        const status = (e as { context?: { status?: number } })?.context?.status;
        if (status === 400 && get().ending[id])
          throw new Closed('This creator is leaving Salt, so your subscription can’t go on.');
        // 409: a payment of yours is on its way.
        if (status !== 409) throw e;
      }
      if (paid) set((me) => ({ paying: { ...me.paying, [id]: Date.now() } }));
      const within = await waitForAccess(id, paid ? PAID : A_LOOK);
      set(({ paying: { [id]: _, ...paying } }) => ({ paying }));
      // Paid steps now come back from the database.
      if (within) void queryClient.invalidateQueries();
      return within;
    }
    const { subscriptions, following, subscribedBefore } = get();
    const { [id]: _, ...ending } = get().ending;
    set({
      ending,
      subscriptions: subscriptions.includes(id) ? subscriptions : [...subscriptions, id],
      subscribedBefore: subscribedBefore.includes(id)
        ? subscribedBefore
        : [...subscribedBefore, id],
      following: following.includes(id) ? following : [id, ...following],
    });
    return true;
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
  changeCard: async (creatorId) => {
    if (!live) return set({ declined: [], unpaid: [] });
    const locked = get().unpaid.length > 0;
    const body = { card: true, creatorId, returnUrl: Linking.createURL('back') };
    const { url } = await call<{ url: string }>('subscribe', 'POST', body);
    await openStripe(url);
    // Stripe takes a moment to pay with it and to tell us.
    for (let i = 0; i < 6; i++) {
      await loadMe(get().id);
      if (!get().declined.length) {
        // Paid steps that were locked come back from the database.
        if (locked) void queryClient.invalidateQueries();
        return;
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
  },
  block: async ({ id, name }) => {
    if (live) await call('safety', 'POST', { block: id });
    const without = (list: string[]) => list.filter((x) => x !== id);
    set((me) => ({
      blocked: [{ id, name }, ...me.blocked.filter((b) => b.id !== id)],
      subscriptions: without(me.subscriptions),
      following: without(me.following),
    }));
    // What's saved on the phone goes too, not only what the server would leave out.
    queryClient.removeQueries({ type: 'inactive' });
    await queryClient.invalidateQueries();
  },
  unblock: async (id) => {
    const before = get().blocked;
    set({ blocked: before.filter((b) => b.id !== id) });
    if (live) {
      const row = { blocker_id: get().id, blocked_id: id };
      const { error } = await db().from('blocks').delete().match(row);
      if (error) {
        set({ blocked: before });
        throw error;
      }
    }
    void queryClient.invalidateQueries();
  },
  setNews: async (kind, on) => {
    const before = get().newsOff;
    const others = before.filter((k) => k !== kind);
    set({ newsOff: on ? others : [...others, kind] });
    if (live)
      await turn('news_off', { person_id: get().id, kind }, on).catch((e: unknown) => {
        set({ newsOff: before });
        throw e;
      });
    void queryClient.invalidateQueries({ queryKey: ['news'] });
  },
  setQuiet: async (creatorId, on) => {
    const before = get().quiet;
    const others = before.filter((id) => id !== creatorId);
    set({ quiet: on ? [...others, creatorId] : others });
    if (live) {
      const row = { person_id: get().id, creator_id: creatorId };
      await turn('news_quiet', row, !on).catch((e: unknown) => {
        set({ quiet: before });
        throw e;
      });
    }
    void queryClient.invalidateQueries({ queryKey: ['news'] });
  },
  sendCode: async (email) => {
    if (!live) return;
    const sent = await signIn({ email: email.trim() });
    set({ codeLength: sent?.digits ?? 6 });
  },
  verifyCode: async (email, code) => {
    if (!live) return set({ signedIn: true, named: false });
    const given = { email: email.trim(), code: code.trim() };
    const found = await signIn(given).catch(async (e: { status?: number }) => {
      if (e.status !== 403) throw e;
      // Not the code from the email. Apple's reviewer can't read that one, and has another (functions/review).
      const { data } = await db().functions.invoke<{ token?: string }>('review', { body: given });
      if (!data?.token) throw e;
      return data;
    });
    const { error } = await db().auth.verifyOtp({ token_hash: found!.token!, type: 'email' });
    if (error) throw error;
    // The session listener (session.ts) loads the rest.
  },
  signOut: async () => {
    if (live) await forgetPhone();
    set(signedOut);
    if (live) {
      await forgetCache();
      await db().auth.signOut();
    }
  },
  sayAIYes: async () => {
    if (live) {
      const { error } = await db().rpc('say_ai_yes');
      if (error) throw error;
    }
    set({ aiYes: true });
  },
  setRecipeEmails: async (creatorId, on) => {
    const before = get().emailsOff;
    set({
      emailsOff: on ? before.filter((c) => c !== creatorId) : [...new Set([...before, creatorId])],
    });
    if (!live) return;
    const { error } = await db()
      .from('email_prefs')
      .upsert(
        { person_id: get().id, creator_id: creatorId, new_recipes: on },
        { onConflict: 'person_id,creator_id' },
      );
    if (error) {
      set({ emailsOff: before });
      throw error;
    }
  },
  setSettings: async (change) => {
    const row = {
      ...(change.price === undefined ? {} : { price_cents: Math.round(change.price) * 100 }),
      ...(change.trialDays === undefined ? {} : { trial_days: change.trialDays }),
      ...(change.emailOnPublish === undefined ? {} : { email_on_publish: change.emailOnPublish }),
    };
    if (live) {
      const { error } = await db().from('profiles').update(row).eq('id', get().id);
      if (error) throw error;
    } else {
      // Sample data stands in for the server: keep the change there too.
      Object.assign(ME, change);
    }
    queryClient.setQueryData(['creator', get().id], (c: object | undefined) =>
      c ? { ...c, ...change } : c,
    );
    void queryClient.invalidateQueries({ queryKey: ['creator', get().id] });
  },
  updateProfile: async (name, bio) => {
    const clean = { name: name.trim().slice(0, 60), bio: bio.trim().slice(0, 300) };
    if (live) {
      const { error } = await db().from('profiles').update(clean).eq('id', get().id);
      if (error) throw error;
    }
    // The database says the same: another name than the one it gave them.
    set({ named: get().named || clean.name !== get().name, name: clean.name });
    queryClient.setQueryData(['creator', get().id], (c: object | undefined) =>
      c ? { ...c, ...clean } : c,
    );
    if (live) void queryClient.invalidateQueries();
  },
  readLink: async () => {
    if (live) {
      const { data, error } = await db()
        .from('profiles')
        .select('link')
        .eq('id', get().id)
        .maybeSingle();
      if (error) throw error;
      set({ link: (data as { link: string | null } | null)?.link ?? '' });
    } else if (!get().link) set({ link: 'you' });
    return get().link;
  },
  changeLink: async (wanted) => {
    if (live) {
      const { data, error } = await db().rpc('change_link', { wanted });
      if (error) throw error;
      const { link, error: wrong } = data as { link?: string; error?: LinkProblem };
      if (!link) return wrong ?? 'letters';
      set({ link });
    } else {
      // Enough of the server's rules to see each answer on sample data.
      const link = wanted.trim().toLowerCase();
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(link) || link.length < 2 || link.length > 30)
        return 'letters';
      if (['salt', 'support', 'terms'].includes(link)) return 'kept';
      if (link === 'maria') return 'taken';
      set({ link });
    }
    void queryClient.invalidateQueries({ queryKey: ['creator', get().id] });
    return null;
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
    const { on } = live
      ? await call<{ on?: string | null }>('account', 'DELETE')
      : await get().askLeaving();
    if (on) set({ leavingOn: on });
    else await get().signOut();
    void queryClient.invalidateQueries();
    return on ?? null;
  },
  askLeaving: async () => {
    if (live) return call('account', 'GET');
    const { subscribers } = ME;
    return { subscribers, on: subscribers ? '2027-01-26T12:00:00Z' : null };
  },
  stay: async () => {
    if (live) await call('account', 'POST', { stay: true });
    set({ leavingOn: null });
  },
  checkPayouts: async () => {
    if (live) {
      type Said = { ready: boolean; missing?: string[]; next?: string | null };
      const { ready, missing, next } = await call<Said>('payouts', 'GET');
      set({ payoutsReady: ready, payoutsMissing: missing ?? [], nextPayout: next ?? null });
    } else if (get().payoutsReady) set({ nextPayout: '2027-01-01' });
    return get().payoutsReady;
  },
  setUpPayouts: async () => {
    if (!live) return set({ payoutsReady: true });
    const { url } = await call<{ url?: string }>('payouts', 'POST', {
      returnUrl: Linking.createURL('back'),
    });
    if (url) await openStripe(url);
  },
}));

/** Loads who you are and your lists after sign-in; clears them after sign-out. */
export async function loadMe(userId: string | null) {
  if (!userId) return useMe.setState({ ...signedOut, calendarRead: true, id: '', name: '' });
  const ids = async (table: string, key: string, owner: string) =>
    ((
      await db().from(table).select(key).eq(owner, userId).order('created_at', { ascending: false })
    ).data ?? []) as unknown as Record<string, string>[];
  const [profile, liked, following, subscriptions, calendar, before, prefs, links, safety, terms] =
    await Promise.all([
      db().from('profiles').select('name,named,link').eq('id', userId).maybeSingle(),
      ids('likes', 'recipe_id', 'user_id'),
      ids('follows', 'creator_id', 'follower_id'),
      db()
        .from('subscriptions')
        .select('creator_id,cancel_at_period_end,current_period_end,status')
        .eq('fan_id', userId),
      db()
        .from('calendar_entries')
        .select('id,recipe_id,day,meal,ready_at,begins,created_at')
        .eq('owner_id', userId)
        .order('created_at'),
      db().from('past_subscriptions').select('creator_id').eq('fan_id', userId),
      db()
        .from('email_prefs')
        .select('creator_id')
        .eq('person_id', userId)
        .eq('new_recipes', false),
      db().rpc('my_linked_memberships'),
      db().rpc('my_safety'),
      db().rpc('my_terms'),
    ]);
  const entries = (calendar.data ?? []) as {
    id: string;
    recipe_id: string;
    day: string | null;
    meal: Meal;
    ready_at: string | null;
    begins: CalendarEntry['begins'];
    created_at: string;
  }[];
  const me = profile.data as {
    name: string;
    named: boolean;
    link: string | null;
  } | null;
  const subs = (subscriptions.data ?? []) as {
    creator_id: string;
    cancel_at_period_end?: boolean;
    current_period_end?: string | null;
    status?: string | null;
  }[];
  const mine = terms.data as {
    payouts_ready: boolean;
    ai_yes: boolean;
    leaving_at: string | null;
  } | null;
  useMe.setState({
    id: userId,
    signedIn: true,
    name: me?.name ?? '',
    named: me?.named ?? true,
    link: me?.link ?? '',
    payoutsReady: mine?.payouts_ready ?? false,
    aiYes: mine?.ai_yes ?? false,
    leavingOn: mine?.leaving_at ?? null,
    ...((safety.data as Pick<
      MeState,
      'owner' | 'suspended' | 'blocked' | 'newsOff' | 'quiet'
    > | null) ?? {
      ...{ owner: false, suspended: false, blocked: [], newsOff: [], quiet: [] },
    }),
    liked: liked.map((r) => r.recipe_id),
    following: following.map((r) => r.creator_id),
    subscriptions: subs.map((r) => r.creator_id),
    subscribedBefore: ((before.data ?? []) as { creator_id: string }[]).map((r) => r.creator_id),
    emailsOff: ((prefs.data ?? []) as { creator_id: string }[]).map((r) => r.creator_id),
    linked: Object.fromEntries(
      ((links.data ?? []) as { creator_id: string; expires_at: string }[]).map((r) => [
        r.creator_id,
        r.expires_at,
      ]),
    ),
    declined: subs
      .filter((r) => r.status === 'past_due' || r.status === 'unpaid')
      .map((r) => r.creator_id),
    unpaid: subs.filter((r) => r.status === 'unpaid').map((r) => r.creator_id),
    ending: Object.fromEntries(
      subs
        .filter((r) => r.cancel_at_period_end && r.current_period_end)
        .map((r) => [r.creator_id, r.current_period_end as string]),
    ),
    // Couldn't be read: what was there stays.
    ...(!calendar.error && {
      calendarRead: true,
      calendar: entries.map((e) => ({
        id: e.id,
        recipeId: e.recipe_id,
        day: e.day,
        meal: e.meal,
        readyAt: e.ready_at,
        begins: e.begins,
        createdAt: e.created_at,
      })),
    }),
  });
}

/** Free recipes, your own, and recipes by creators you subscribe to (and pay, once the free trial is over) play in full. */
export const canWatch = (
  recipe: Recipe,
  me: { id: string; subscriptions: string[]; unpaid?: string[]; linked?: Record<string, string> },
  now = Date.now(),
) =>
  recipe.access === 'free' ||
  recipe.creator.id === me.id ||
  (me.subscriptions.includes(recipe.creator.id) && !me.unpaid?.includes(recipe.creator.id)) ||
  linkedUntil(me, recipe.creator.id, now) !== null;

/** When your Substack bridge to a creator ends (ISO), or null if you have none running. */
export function linkedUntil(
  me: { linked?: Record<string, string> },
  creatorId: string,
  now = Date.now(),
): string | null {
  const until = me.linked?.[creatorId];
  return until && Date.parse(until) > now ? until : null;
}
