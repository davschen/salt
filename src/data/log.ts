import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { db, live } from './backend';

type Note = {
  at: string;
  /** Whose it is: the database takes only your own. */
  user_id: string;
  kind: 'error' | 'info';
  area: string;
  message: string;
  detail: Record<string, unknown> | null;
  platform: string;
  app_version: string;
};
const KEPT = 'salt.notes';
/** Of a day without a connection, the last ones say most. */
const MOST = 200;
/** What couldn't be sent yet, oldest first; null until it's read from the phone. */
let waiting: Note[] | null = null;
let sending = false;

/**
 * Notes from the phone for problems that only show on a device (agents read them with SQL from
 * `public.client_logs`). Fire and forget: never throws, never slows the app, does nothing when
 * signed out or on sample data. Without a connection they're kept, with their time, and go with the next that gets through.
 * Keep `area` short ("frames", "upload") and never put personal data in the message.
 */
export function logEvent(
  kind: Note['kind'],
  area: string,
  message: string,
  detail?: Record<string, unknown>,
) {
  // Also in the console, so simulator runs (app-log.txt from ios-screens) show it.
  console.log(`[salt:${kind}] [${area}] ${message}`, detail ? JSON.stringify(detail) : '');
  if (!live) return;
  const at = new Date().toISOString();
  void (async () => {
    try {
      const { data } = await db().auth.getSession();
      if (!data.session) return;
      waiting ??= await read();
      waiting.push({
        ...{ at, user_id: data.session.user.id, kind },
        area: area.slice(0, 60),
        message: message.slice(0, 2000),
        detail: detail ?? null,
        platform: `${Platform.OS} ${Platform.Version}`.slice(0, 40),
        // The commit it was published from (eas-update.yml), to tell a bug from an app not reopened.
        app_version:
          `${Constants.expoConfig?.version ?? ''} ${process.env.EXPO_PUBLIC_BUILD ?? ''}`.trim(),
      });
      await sendNotes();
    } catch {
      // Logging must never break the app.
    }
  })();
}

const read = async (): Promise<Note[]> =>
  JSON.parse((await AsyncStorage.getItem(KEPT).catch(() => null)) ?? '[]') as Note[];

/** Sends all there is, one go at a time; what doesn't get through is kept on the phone. */
async function sendNotes() {
  if (sending || !waiting?.length) return;
  sending = true;
  let failed = false;
  try {
    while (waiting.length && !failed) {
      const now = waiting.slice(0, 50);
      const me = (await db().auth.getSession()).data.session?.user.id;
      const mine = now.filter((n) => n.user_id === me);
      const { error } = mine.length ? await db().from('client_logs').insert(mine) : { error: null };
      // Refused, not lost: the same again would be too.
      failed = Boolean(error && !error.code);
      if (!failed) waiting = waiting.slice(now.length);
    }
  } catch {
    failed = true;
  } finally {
    sending = false;
  }
  waiting = waiting.slice(-MOST);
  if (failed) await AsyncStorage.setItem(KEPT, JSON.stringify(waiting));
  else await AsyncStorage.removeItem(KEPT);
}

/** The message of anything thrown. */
export const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
