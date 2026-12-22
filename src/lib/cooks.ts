import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * What you're cooking, saved on this phone: one record per recipe, from the first step until you
 * finish or stop cooking, however long that takes. Steps are chapter positions (as in
 * `recipe.chapters`), so an intro doesn't shift them.
 */
export type CookTimer = {
  id: string;
  step: number;
  /** Which of the step's repeats it's the wait of (0 is the first). */
  round: number;
  label: string;
  /** How long it was set for, with any time added since (ms). */
  total: number;
  /** When it ends (ms since 1970): never a ticking count, so it's right after any time away. */
  endsAt: number;
  /** Paused, with this much left (ms); `endsAt` means nothing until it goes on. */
  paused?: number;
  /** What the phone's notification says when it ends. */
  notice: { title: string; body: string };
  /** It rang, and someone tapped it. */
  heard?: true;
};

/** Something to be reminded of: work whose time comes with no timer running for it. */
export type Reminder = { step: number; at: number; title: string; body: string };

export type Cooking = {
  /** The step you're on; null until you've gone to one (only the servings are set). */
  step: number | null;
  /** Repeats done so far, by step. */
  rounds: Record<number, number>;
  serves: number;
  finished: number[];
  timers: CookTimer[];
  /** When you want it ready (ms since 1970). */
  readyAt: number | null;
  /** Starts you moved by hand in the schedule (`momentId` → ms). */
  pins?: Record<string, number>;
  /** You agreed on a schedule: what's next in it, for the phone to remind you of. */
  reminders?: Reminder[];
  /** When it was last open. */
  at: number;
};

export const useCookStore = create<{ cooks: Record<string, Cooking> }>()(
  persist(() => ({ cooks: {} as Record<string, Cooking> }), {
    name: 'salt.cooks',
    storage: createJSONStorage(() => AsyncStorage),
  }),
);

/** Whether saved cooks have been read from the phone: until then, "none" might be wrong. */
export const useCooksReady = () =>
  useSyncExternalStore(
    (changed) => useCookStore.persist.onFinishHydration(changed),
    () => useCookStore.persist.hasHydrated(),
  );

export const useCooking = (recipeId: string): Cooking | undefined =>
  useCookStore((s) => s.cooks[recipeId]);

/** Changes a recipe's cook, starting its record if it has none. */
export function updateCook(
  recipeId: string,
  serves: number,
  change: (cook: Cooking) => Partial<Cooking>,
) {
  useCookStore.setState((s) => {
    const cook = s.cooks[recipeId] ?? {
      step: null,
      rounds: {},
      serves,
      finished: [],
      timers: [],
      readyAt: null,
      at: 0,
    };
    return { cooks: { ...s.cooks, [recipeId]: { ...cook, ...change(cook), at: Date.now() } } };
  });
}

/** Seen just now; nothing if there's no cook. */
export const touchCook = (recipeId: string) => {
  const cook = useCookStore.getState().cooks[recipeId];
  if (cook) updateCook(recipeId, cook.serves, () => ({}));
};

/** Finished, or Stop cooking: nothing is kept. */
export const forgetCook = (recipeId: string) =>
  useCookStore.setState((s) => {
    const { [recipeId]: _, ...cooks } = s.cooks;
    return { cooks };
  });

/** The list with `item` in it once. */
export const withItem = (list: number[], item: number) =>
  list.includes(item) ? list : [...list, item];
