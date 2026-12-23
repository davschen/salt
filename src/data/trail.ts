import AsyncStorage from '@react-native-async-storage/async-storage';

import { errorText, logEvent } from './log';

/**
 * What the phone was doing when the app went down. A crash takes unsent notes with it, so the last
 * thing under way is kept on the phone and logged the next time the app opens. (Closing the app
 * midway leaves the same trace.)
 */
const KEY = 'salt.trail';

/** This is about to be done. No personal data. */
export const underWay = (what: string) =>
  AsyncStorage.setItem(KEY, `${new Date().toISOString()} ${what}`).catch(() => {});

/** It's done: nothing to report. */
export const allDone = () => AsyncStorage.removeItem(KEY).catch(() => {});

type Handler = (error: unknown, fatal?: boolean) => void;
type Utils = { getGlobalHandler: () => Handler; setGlobalHandler: (next: Handler) => void };

/** At the app's start: reports what was left, and from here on keeps errors that end the app. */
export async function reportCrash() {
  const utils = (globalThis as { ErrorUtils?: Utils }).ErrorUtils;
  const usual = utils?.getGlobalHandler();
  utils?.setGlobalHandler((error, fatal) => {
    if (!fatal) return usual?.(error, fatal);
    // The app ends in `usual`: keep it first, but never hang on that.
    const kept = underWay(`error: ${errorText(error)}`);
    const late = new Promise((resolve) => setTimeout(resolve, 500));
    void Promise.race([kept, late]).then(() => usual?.(error, fatal));
  });
  const left = await AsyncStorage.getItem(KEY).catch(() => null);
  if (!left) return;
  logEvent('error', 'crash', left);
  await allDone();
}
