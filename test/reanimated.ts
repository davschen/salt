/**
 * Reanimated for Jest: its own mock doesn't load there (the native module is missing). Values
 * jump straight to where they were going, and animated views are plain ones.
 */
import { FlatList, ScrollView, Text, View } from 'react-native';

type Done = ((finished: boolean) => void) | undefined;

export function useSharedValue<T>(initial: T) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react') as typeof import('react');
  const [shared] = React.useState(() => {
    const box = {
      value: initial,
      get: () => box.value,
      set: (next: T) => {
        box.value = next;
      },
    };
    return box;
  });
  return shared;
}
export function makeMutable<T>(initial: T) {
  const box = {
    value: initial,
    get: () => box.value,
    set: (next: T) => {
      box.value = next;
    },
  };
  return box;
}
/** Between the first two of a range, or beyond them. */
export const interpolate = (x: number, [a, b]: number[], [from, to]: number[], _how?: string) =>
  from + Math.max(0, Math.min(1, (x - a) / (b - a))) * (to - from);
export const useScrollOffset = () => useSharedValue(0);
export const useAnimatedRef = () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react') as typeof import('react');
  return React.useRef(null);
};
/** Nothing is laid out in Jest. */
export const measure = () => null;
export const useAnimatedReaction = () => {};
type Scrolled = { nativeEvent: object };
export const useAnimatedScrollHandler =
  ({ onScroll }: { onScroll?: (e: object) => void }) =>
  (e: Scrolled) =>
    onScroll?.(e.nativeEvent);
export const useAnimatedStyle = <T>(style: () => T) => style();
export const useAnimatedProps = useAnimatedStyle;
export const withSpring = <T>(to: T, _config?: object, done?: Done) => {
  done?.(true);
  return to;
};
export const withTiming = withSpring;
export const withDelay = <T>(_wait: number, to: T) => to;
const same = (t: number) => t;
export const Easing = {
  linear: same,
  cubic: same,
  bezier: () => same,
  out: (f: (t: number) => number) => f,
};
export const withRepeat = <T>(to: T) => to;

// The gesture library looks for these.
export const useReducedMotion = () => false;
export const useHandler = () => ({ context: {}, doDependenciesDiffer: false });
export const useEvent = () => () => {};
export const useComposedEventHandler = () => () => {};
export const setGestureState = () => {};
export const isSharedValue = (value: unknown) => Boolean(value && typeof value === 'object');

const createAnimatedComponent = (component: unknown) => component;
const Animated = { View, Text, ScrollView, FlatList, createAnimatedComponent, call: () => {} };
export default Animated;
