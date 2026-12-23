import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { Uniwind } from 'uniwind';

/** The user's Appearance setting (Profile > Settings > Appearance). Default: system. */
export type AppearancePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'salt.appearance';

// The saved choice, kept here because the theme engine only reports the resolved theme
// (light or dark), not whether the user picked "system".
let preference: AppearancePreference = 'system';
const listeners = new Set<() => void>();

function isPreference(value: unknown): value is AppearancePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

function apply(next: AppearancePreference) {
  preference = next;
  Uniwind.setTheme(next);
  listeners.forEach((listener) => listener());
}

/** Reads the saved preference and applies it. Call once at startup, before the first screen shows. */
export async function restoreAppearance(): Promise<AppearancePreference> {
  let saved: AppearancePreference = 'system';
  try {
    const value = await AsyncStorage.getItem(STORAGE_KEY);
    if (isPreference(value)) saved = value;
  } catch {
    // Storage can be unavailable (some web contexts). Fall back to following the device.
  }
  // Following the system is the theme engine's default: leave the device setting untouched then,
  // since asking iOS to "reset to system" when nothing was overridden can pin the app to one mode.
  if (saved === 'system') preference = saved;
  else apply(saved);
  return saved;
}

/** Applies a new preference immediately and saves it on the device. */
export function setAppearance(next: AppearancePreference) {
  apply(next);
  AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {
    // Not saving is acceptable; the choice still applies for this session.
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Current preference plus a setter. */
export function useAppearance(): [AppearancePreference, (next: AppearancePreference) => void] {
  const current = useSyncExternalStore(
    subscribe,
    () => preference,
    () => 'system' as AppearancePreference,
  );
  return [current, setAppearance];
}
