import { useIsFocused, usePathname } from 'expo-router';
import { useEffect, useId } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { FLOAT_GAP } from '@/ui';

import { useLayers } from './recipe-layer';

/** Space a tab screen leaves at the bottom (plus the safe area) so content scrolls clear of the floating tab bar. */
const TAB_BAR_CLEARANCE = 96;

/** The floating tab bar's height and its gap to the bottom of the screen. */
export const TAB_BAR_HEIGHT = 62;
export const tabBarBottom = (safeBottom: number) => Math.max(safeBottom - 8, 12);
/** Where the tab bar's top edge sits, measured up from the bottom of the screen. */
const tabBarTop = (safeBottom: number) => tabBarBottom(safeBottom) + TAB_BAR_HEIGHT;

/** Where what floats over the tab bar begins: the bar, or a toast without one. */
export const aboveTabBar = (safeBottom: number) => tabBarTop(safeBottom) + FLOAT_GAP;

/** The Continue cooking bar's height. */
export const COOK_BAR_HEIGHT = 56;

/**
 * What the toast has to clear: the heights of the bars showing over the tab bar (Continue cooking, the
 * calendar's Subscribe), and of the buttons at the bottom of the page you're on.
 */
export const useStack = create<{
  bars: { cook: number; locked: number };
  feet: { id: string; height: number }[];
}>()(() => ({ bars: { cook: 0, locked: 0 }, feet: [] }));
export const setBar = (bar: 'cook' | 'locked', height: number) =>
  useStack.setState(({ bars }) =>
    bars[bar] === height ? {} : { bars: { ...bars, [bar]: height } },
  );

/** For a page with buttons fixed at its bottom: how tall that is (safe area too), while it's the one you see. */
export function useFoot(height: number) {
  const id = useId();
  const here = useIsFocused();
  useEffect(() => {
    if (!here || !height) return;
    useStack.setState(({ feet }) => ({
      feet: [...feet.filter((f) => f.id !== id), { id, height }],
    }));
    return () => useStack.setState(({ feet }) => ({ feet: feet.filter((f) => f.id !== id) }));
  }, [id, here, height]);
}

const TABS = ['/', '/calendar', '/profile'];
/** On one of the main pages, with nothing playing over it. */
export function useOnTabs() {
  const playing = useLayers((s) => s.layers.length > 0);
  return TABS.includes(usePathname()) && !playing;
}

/** Where the toast's lower edge goes, from the bottom of the screen: 12 over whatever is there. */
export function useToastPlace() {
  const { bottom } = useSafeAreaInsets();
  const { bars, feet } = useStack();
  const playing = useLayers((s) => s.layers.length > 0);
  const tabs = useOnTabs();
  if (tabs) {
    const bar = bars.locked || bars.cook;
    return aboveTabBar(bottom) + (bar ? bar + FLOAT_GAP : 0);
  }
  // Over a video: clear of its chapters and buttons, as high as over the tab bar.
  if (playing) return aboveTabBar(bottom);
  const foot = feet[feet.length - 1]?.height ?? bottom;
  return foot + FLOAT_GAP;
}

/** `TAB_BAR_CLEARANCE`, and the Continue cooking bar too while it shows. */
export const useTabBarClearance = () =>
  TAB_BAR_CLEARANCE + (useStack((s) => s.bars.cook) ? COOK_BAR_HEIGHT + FLOAT_GAP : 0);
