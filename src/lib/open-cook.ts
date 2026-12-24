import { usePathname, useRouter } from 'expo-router';
import { create } from 'zustand';

import { updateCook, useCookStore } from './cooks';

/** A step cook mode was asked to open on, until it has. */
export const useCookJump = create<{ to: { recipeId: string; step: number } | null }>()(() => ({
  to: null,
}));

/** Has cook mode open on this step. False: that cook is over (finished or stopped since). */
export function aimCook(recipeId: string, step: number) {
  const cook = useCookStore.getState().cooks[recipeId];
  if (!cook) return false;
  updateCook(recipeId, cook.serves, () => ({ step }));
  useCookJump.setState({ to: { recipeId, step } });
  return true;
}

/** Opens cook mode right on a step (a chapter position), from anywhere: a notification, the bar. */
export function useOpenCook() {
  const router = useRouter();
  const pathname = usePathname();
  return (recipeId: string, step: number) => {
    if (!aimCook(recipeId, step)) return;
    const path = `/cook/${recipeId}` as const;
    if (pathname === path) return;
    if (pathname.startsWith('/cook/')) router.replace(path);
    else router.push(path);
  };
}
