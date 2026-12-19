import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  dehydrate,
  hydrate,
  QueryClient,
  type DehydratedState,
  type Query,
} from '@tanstack/react-query';

/**
 * The app's one query cache, so viewer changes (sign-in, subscribing) can refresh what's shown.
 * Reads stay fresh for a minute (no refetch on every screen), and are kept a day.
 */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, gcTime: 24 * 60 * 60_000 } },
});

/** What's saved on the phone between launches: what screens show first, never your library. */
const KEPT = new Set(['feed', 'recipe', 'recipes', 'creator', 'creator-recipes', 'comments']);
const KEY = 'salt.query-cache.v1';
/** Signed video links last 6 hours; anything older would only fail to play. */
const MAX_AGE = 5 * 60 * 60_000;
const keep = (q: Query) => KEPT.has(String(q.queryKey[0])) && q.state.status === 'success';

/**
 * Opens with last time's data, so Home, Saves and Profile show something at once, then
 * refreshes in the background. Saves the cache again a moment after it changes.
 */
export async function restoreCache(client: QueryClient) {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const { at, state } = JSON.parse(raw) as { at: number; state: DehydratedState };
      if (Date.now() - at < MAX_AGE) hydrate(client, state);
    }
  } catch {
    // A bad or old cache only costs a normal first load.
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  return client.getQueryCache().subscribe(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const state = dehydrate(client, { shouldDehydrateQuery: keep });
      void AsyncStorage.setItem(KEY, JSON.stringify({ at: Date.now(), state })).catch(() => {});
    }, 2000);
  });
}

/** Signing out (or in as someone else) starts from an empty cache. */
export const forgetCache = () => AsyncStorage.removeItem(KEY).catch(() => {});
