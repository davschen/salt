import AsyncStorage from '@react-native-async-storage/async-storage';

import { AppState } from 'react-native';

import { errorText, logEvent } from './log';
import { useOnline } from './online';

/**
 * What the phone was doing when the app went down. A crash takes unsent notes with it, so the last
 * thing under way is kept on the phone and logged the next time the app opens, with what tells a crash from
 * somebody closing it: "left" means the app was in the background when it ended, and "low memory" that the phone had
 * asked it for some. (iPhones don't say how much an app uses.)
 */
const KEY = 'salt.trail';
let last: string | null = null;
let low = 0;

const keep = () => {
  if (!last) return Promise.resolve();
  const state = /^(background|inactive)$/.test(AppState.currentState ?? '') ? ', left' : '';
  const memory = low ? `, low memory ${low}×` : '';
  const line = useOnline.getState().offline ? ', offline' : '';
  return AsyncStorage.setItem(KEY, `${last}${state}${memory}${line}`).catch(() => {});
};

/** This is about to be done. No personal data. */
export const underWay = (what: string) => {
  last = `${new Date().toISOString()} ${what}`;
  return keep();
};

/** It's done: nothing to report. */
export const allDone = () => {
  last = null;
  return AsyncStorage.removeItem(KEY).catch(() => {});
};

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
  AppState.addEventListener('change', () => void keep());
  AppState.addEventListener('memoryWarning', () => {
    low++;
    void keep();
  });
  const left = await AsyncStorage.getItem(KEY).catch(() => null);
  if (!left) return;
  logEvent('error', 'crash', left);
  await allDone();
}
