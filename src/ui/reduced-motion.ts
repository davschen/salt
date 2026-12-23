import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

// Read once at start, then kept up to date, so animations never wait on an async check (and a
// change made while the app is open applies at once, not the next time a screen opens).
let current = false;
const listeners = new Set<() => void>();
const set = (value: boolean) => {
  current = value;
  listeners.forEach((l) => l());
};
void AccessibilityInfo.isReduceMotionEnabled?.()
  .then(set)
  .catch(() => {});
AccessibilityInfo.addEventListener?.('reduceMotionChanged', set);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Whether Reduce Motion is on: animations then just show the end state (design system 8). */
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, () => current);
}
