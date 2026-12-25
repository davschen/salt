import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Recipe } from '@/data';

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
  /** Cook mode has shown you it's done. */
  seen?: true;
};

/** Something to be reminded of: starting, in time. */
export type Reminder = { step: number; at: number; title: string; body: string };

export type Cooking = {
  /** The step you're on; null until you've gone to one (only the servings are set). */
  step: number | null;
  /** Repeats done so far, by step. */
  rounds: Record<number, number>;
  serves: number;
  finished: number[];
  /**
   * When each repeat's work was done and when its wait was over (ms since 1970), by `step-round`. Not there for
   * what was done before 2026-12-24.
   */
  times?: Record<string, { worked?: number; over?: number }>;
  timers: CookTimer[];
  /** When you want it ready (ms since 1970). */
  readyAt: number | null;
  /** You said Start now: under way, before anything's done. */
  began?: true;
  /** When it was planned for, if you started now instead and it's ready at another time. */
  instead?: number;
  /** When you chose to start what's before a long rest: minutes after midnight, by its first step. */
  begins?: Record<number, number>;
  /** Agreed on before the calendar reminded you (2026-12-24), and not on it: when to start. */
  reminders?: Reminder[];
  /** One from before the calendar had them (2026-12-24), still to be put there (`useKeepStarts`). */
  agreed?: true;
  /** Where the recipe's chapters started when these steps were counted (`keptPlace`). */
  starts?: number[];
  /** When it was last open. */
  at: number;
};

/** A recipe you haven't been at. */
export const NOT_BEGUN: Cooking = {
  ...{ step: null, rounds: {}, serves: 0, finished: [], timers: [], readyAt: null, at: 0 },
};

export const useCookStore = create<{
  cooks: Record<string, Cooking>;
  /** When you last finished or stopped each: what was planned to start before that is dealt with. */
  ended: Record<string, number>;
}>()(
  persist(() => ({ cooks: {} as Record<string, Cooking>, ended: {} as Record<string, number> }), {
    name: 'salt.cooks',
    storage: createJSONStorage(() => AsyncStorage),
    version: 1,
    migrate: (saved) => {
      const { cooks } = saved as { cooks: Record<string, Cooking> };
      return {
        cooks: Object.fromEntries(
          Object.entries(cooks).map(([id, c]) => [id, c.reminders ? { ...c, agreed: true } : c]),
        ),
      };
    },
  }),
);

/** Whether saved cooks have been read from the phone: until then, "none" might be wrong. */
export const useCooksReady = () =>
  useSyncExternalStore(
    (changed) => useCookStore.persist.onFinishHydration(changed),
    () => useCookStore.persist.hasHydrated(),
  );

/**
 * The same cook in the recipe as it is now: its creator may have moved, joined or split steps
 * since. Each step you've been at becomes the one that shows that part of the video; a joined step
 * isn't done until all of it was.
 */
export function keptPlace(cook: Cooking, recipe: Pick<Recipe, 'chapters' | 'intro' | 'media'>) {
  const now = recipe.chapters.map((c) => c.start);
  // Locked since: only the intro comes back, and that says nothing about the steps.
  if (now.length < 2) return cook;
  const was = cook.starts ?? now;
  if (was.length === now.length && was.every((start, i) => start === now[i]))
    return cook.starts ? cook : { ...cook, starts: now };
  const { duration } = recipe.media;
  const first = recipe.intro && now.length > 1 ? 1 : 0;
  const end = (starts: number[], i: number) => starts[i + 1] ?? duration;
  const middle = (starts: number[], i: number) => (starts[i] + end(starts, i)) / 2;
  const showing = (starts: number[], t: number) => starts.findLastIndex((start) => start <= t);
  const to = (step: number) => {
    // Split: its first part. Joined to another: that one.
    const part = now.findIndex((_, i) => {
      const m = middle(now, i);
      return m >= was[step] && m < end(was, step);
    });
    return Math.max(first, part >= 0 ? part : showing(now, middle(was, step)));
  };
  const steps = was.map((_, i) => to(i));
  const at = (step: number) => steps[step] ?? Math.min(step, now.length - 1);
  const finished = now.flatMap((_, i) => {
    const from = new Set([
      showing(was, middle(now, i)),
      ...steps.flatMap((n, old) => (n === i ? old : [])),
    ]);
    return i >= first && [...from].every((old) => cook.finished.includes(old)) ? i : [];
  });
  const timers = cook.timers.map((t) => ({
    ...t,
    id: `${at(t.step)}-${t.round}`,
    step: at(t.step),
  }));
  return {
    ...cook,
    ...{ starts: now, finished },
    step: cook.step === null ? null : at(cook.step),
    rounds: Object.fromEntries(
      Object.entries(cook.rounds).map(([step, done]) => [at(Number(step)), done]),
    ),
    times:
      cook.times &&
      Object.fromEntries(
        Object.entries(cook.times).map(([key, times]) => {
          const [step, round] = key.split('-').map(Number);
          return [`${at(step)}-${round}`, times];
        }),
      ),
    begins:
      cook.begins &&
      Object.fromEntries(
        Object.entries(cook.begins).map(([step, time]) => [at(Number(step)), time]),
      ),
    // A step has one timer: of two joined ones, the one that ends last.
    timers: timers
      .sort((a, b) => b.endsAt - a.endsAt)
      .filter((t, i, all) => all.findIndex((o) => o.step === t.step) === i),
    reminders: cook.reminders?.map((r) => ({ ...r, step: at(r.step) })),
  };
}

/** What you're cooking of this recipe, its steps counted as they are now. */
export function useCooking(recipe: Recipe): Cooking | undefined {
  const saved = useCookStore((s) => s.cooks[recipe.id]);
  const cook = saved && keptPlace(saved, recipe);
  useEffect(() => {
    if (cook && cook !== saved)
      useCookStore.setState((s) => ({ cooks: { ...s.cooks, [recipe.id]: cook } }));
  }, [cook, saved, recipe.id]);
  return cook;
}

/** Changes a recipe's cook, starting its record if it has none. */
export function updateCook(
  recipeId: string,
  serves: number,
  change: (cook: Cooking) => Partial<Cooking>,
) {
  useCookStore.setState((s) => {
    const cook = s.cooks[recipeId] ?? { ...NOT_BEGUN, serves };
    return { cooks: { ...s.cooks, [recipeId]: { ...cook, ...change(cook), at: Date.now() } } };
  });
}

/** Seen just now; nothing if there's no cook. */
export const touchCook = (recipeId: string) => {
  const cook = useCookStore.getState().cooks[recipeId];
  if (cook) updateCook(recipeId, cook.serves, () => ({}));
};

/** Finished, or Stop cooking: nothing is kept. Gives back what undoes it, running timers too. */
export const forgetCook = (recipeId: string) => {
  const { [recipeId]: was, ...cooks } = useCookStore.getState().cooks;
  useCookStore.setState((s) => ({ cooks, ended: { ...s.ended, [recipeId]: Date.now() } }));
  return () => {
    if (was) useCookStore.setState((s) => ({ cooks: { ...s.cooks, [recipeId]: was } }));
  };
};

/** Notes when a repeat's work was done, or its wait was over; the first time counts. */
export const timed = (cook: Cooking, step: number, round: number, what: 'worked' | 'over') => {
  const key = `${step}-${round}`;
  return { ...cook.times, [key]: { [what]: Date.now(), ...cook.times?.[key] } };
};

/** A step is finished: all of it, or what was left of it. */
export const finishStep = (cook: Cooking, step: number) => ({
  finished: withItem(cook.finished, step),
  times: timed(cook, step, Math.max(0, (cook.rounds[step] ?? 1) - 1), 'over'),
});

/** The list with `item` in it once. */
export const withItem = (list: number[], item: number) =>
  list.includes(item) ? list : [...list, item];
