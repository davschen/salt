import { useMemo } from 'react';

import { canWatch, MEALS, useMe, useRecipes, type CalendarEntry, type Recipe } from '@/data';

/** An entry with its recipe, and whether you can still open it (a lapsed subscription locks it). */
export type Planned = CalendarEntry & { recipe: Recipe; locked: boolean; subscriber: boolean };

/** Your calendar with each entry's recipe (entries whose recipe hasn't loaded yet are left out). */
export function usePlanned(): Planned[] {
  const calendar = useMe((m) => m.calendar);
  const myId = useMe((m) => m.id);
  const subscriptions = useMe((m) => m.subscriptions);
  const ids = useMemo(() => [...new Set(calendar.map((e) => e.recipeId))].sort(), [calendar]);
  const { data } = useRecipes(ids);
  return useMemo(() => {
    const byId = new Map((data ?? []).map((r) => [r.id, r]));
    return calendar.flatMap((e) => {
      const recipe = byId.get(e.recipeId);
      if (!recipe) return [];
      const subscriber = recipe.access === 'paid' && recipe.creator.id !== myId;
      return [{ ...e, recipe, subscriber, locked: !canWatch(recipe, { id: myId, subscriptions }) }];
    });
  }, [calendar, data, myId, subscriptions]);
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

export const MEAL_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' } as const;
