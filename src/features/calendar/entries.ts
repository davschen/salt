import { useMemo } from 'react';

import { canWatch, dayOf, MEALS, useMe, useRecipes, type CalendarEntry, type Recipe } from '@/data';
import { momentName, planFor } from '@/lib/cook-plan';
import { useCookStore, type Cooking } from '@/lib/cooks';
import { readyOf } from '@/lib/meals';
import type { Schedule } from '@/lib/schedule';

/** An entry with its recipe, and whether you can still open it (a lapsed subscription locks it). */
export type Planned = CalendarEntry & {
  recipe: Recipe;
  locked: boolean;
  subscriber: boolean;
  /** When to do what, for a planned recipe long enough to need it. */
  plan?: Schedule | null;
};

/** Work for a recipe on a day before the one it's planned for. */
export type Prep = { entry: Planned; name: string; at: number };

const thisMinute = () => Math.floor(Date.now() / 60_000) * 60_000;

/**
 * An entry's plan for its ready time. Once that can't be made from now (it's under way, or its
 * first day has gone by), as it would have been, so its days stay put.
 */
export function planOf(entry: Planned, cook: Cooking | undefined): Schedule | null {
  const ready = readyOf(entry);
  if (ready === null || entry.locked) return null;
  // Starts you moved in the schedule count here too.
  const pins = cook?.readyAt === ready ? cook.pins : undefined;
  const from = (now: number) =>
    planFor(entry.recipe, undefined, now, { ready, pins: pins ?? {}, exact: true });
  return from(thisMinute()) ?? from(ready - 14 * 86_400_000);
}

/** Your calendar with each entry's recipe (entries whose recipe hasn't loaded yet are left out). */
export function usePlanned(): Planned[] {
  const calendar = useMe((m) => m.calendar);
  const myId = useMe((m) => m.id);
  const subscriptions = useMe((m) => m.subscriptions);
  const linked = useMe((m) => m.linked);
  const ids = useMemo(() => [...new Set(calendar.map((e) => e.recipeId))].sort(), [calendar]);
  const { data } = useRecipes(ids);
  const cooks = useCookStore((s) => s.cooks);
  return useMemo(() => {
    const byId = new Map((data ?? []).map((r) => [r.id, r]));
    return calendar.flatMap((e) => {
      const recipe = byId.get(e.recipeId);
      if (!recipe) return [];
      // The gold subscriber look is for fans who pay on salt, not Substack-linked ones.
      const subscriber =
        recipe.access === 'paid' &&
        recipe.creator.id !== myId &&
        subscriptions.includes(recipe.creator.id);
      const locked = !canWatch(recipe, { id: myId, subscriptions, linked });
      const entry = { ...e, recipe, subscriber, locked };
      return [{ ...entry, plan: planOf(entry, cooks[e.recipeId]) }];
    });
  }, [calendar, data, myId, subscriptions, linked, cooks]);
}

/** A day's entries in breakfast, lunch, dinner order (then by when they were added). */
export function onDay(planned: Planned[], day: string) {
  return planned
    .filter((e) => e.day === day)
    .sort(
      (a, b) =>
        MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal) || a.createdAt.localeCompare(b.createdAt),
    );
}

/** Earlier work falling on a day, for recipes planned on later ones, in time order. */
export const prepOn = (planned: Planned[], day: string): Prep[] =>
  planned
    .filter((e) => e.day && e.day > day)
    .flatMap((entry) =>
      (entry.plan?.moments ?? [])
        .filter((m) => entry.recipe.chapters[m.step].timing && dayOf(new Date(m.at)) === day)
        .map((m) => ({ entry, name: momentName(entry.recipe, m), at: m.at })),
    )
    .sort((a, b) => a.at - b.at);
