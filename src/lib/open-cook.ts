import { usePathname, useRouter } from 'expo-router';
import { create } from 'zustand';

import { updateCook, useCookStore } from './cooks';
import { useStarts } from './starts';

/** A step cook mode was asked to open on, until it has. */
export const useCookJump = create<{ to: { recipeId: string; step: number } | null }>()(() => ({
  to: null,
}));

/** Where the next cook mode comes from: the Continue bar, below, or nowhere (it takes another's place). */
export const useCookFrom = create<{
  from: 'bar' | 'below' | 'nowhere';
  /** One is on the screen, and draws the bar itself while it's near it. */
  up: boolean;
}>()(() => ({ from: 'below', up: false }));

/** Has cook mode open on this step. False: that cook is over (finished or stopped since). */
export function aimCook(recipeId: string, step: number) {
  const cook = useCookStore.getState().cooks[recipeId];
  if (!cook) return false;
  updateCook(recipeId, cook.serves, () => ({ step }));
  useCookJump.setState({ to: { recipeId, step } });
  return true;
}

/**
 * Opens cook mode right on a step (a chapter position), from anywhere: a notification, the bar. Null: something
 * planned and not begun, which opens on its Overview and stays not begun. A cook that's over since does nothing.
 */
export function useOpenCook() {
  const router = useRouter();
  const pathname = usePathname();
  return (recipeId: string, step: number | null, from: 'bar' | 'below' = 'below') => {
    const cook = useCookStore.getState().cooks[recipeId];
    if (step !== null && cook && cook.step !== null) aimCook(recipeId, step);
    else if (!cook && !useStarts.getState().starts.some((s) => s.recipeId === recipeId)) return;
    const path = `/cook/${recipeId}` as const;
    if (pathname === path) return;
    const cooking = pathname.startsWith('/cook/');
    useCookFrom.setState({ from: cooking ? 'nowhere' : from });
    if (cooking) router.replace(path);
    // Not `push`: a second quick tap would open a second one under the first.
    else router.navigate(path);
  };
}
