import { useSyncExternalStore } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

// Read once at start, then kept up to date (as `useReducedMotion` does).
let current = false;
const listeners = new Set<() => void>();
const set = (value: boolean) => {
  // A browser can't tell, and always answers yes.
  current = value && Platform.OS !== 'web';
  listeners.forEach((l) => l());
};
void AccessibilityInfo.isScreenReaderEnabled?.()
  .then(set)
  .catch(() => {});
AccessibilityInfo.addEventListener?.('screenReaderChanged', set);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Whether VoiceOver (or TalkBack) is on: what hides by itself then stays. */
export const useScreenReader = () => useSyncExternalStore(subscribe, () => current);
