import { dayOf, useMe, type CalendarEntry, type Recipe } from '@/data';

import { underWay } from './cook-plan';
import { updateCook, useCookStore, type Cooking } from './cooks';
import { mealAt, nearestMeal, readyOf } from './meals';
import type { Begins } from './schedule';

/**
 * When a recipe should be ready. On your calendar the entry is the schedule: change one and you've changed the
 * other, and the phone reminds you to start (`starts.ts`). Without one, what you pick stays on this phone, with
 * no reminder. A cook under way keeps the time it was planned for, until you change it in cook mode.
 */
export type Planning = {
  /** Null: nobody has said, or it has gone by. */
  readyAt: number | null;
  /** The starts you chose, for `planFor`. */
  begins?: Begins;
  onCalendar: boolean;
  /** The entry it's too late to start for that: it needs another time first. */
  missed: string | null;
};
type Wanted = { readyAt: number; begins?: Begins };

/** The next time it's on your calendar that isn't over. */
export const nextEntry = (calendar: CalendarEntry[], recipeId: string, now: number) =>
  calendar
    .filter((e) => e.recipeId === recipeId && (readyOf(e) ?? 0) > now)
    .sort((a, b) => readyOf(a)! - readyOf(b)!)[0] as CalendarEntry | undefined;

/** The one you missed: `missedAt` is when it should have been ready. */
export const missedEntry = (
  calendar: CalendarEntry[],
  recipeId: string,
  missedAt: number | null,
) =>
  missedAt === null
    ? undefined
    : calendar.find((e) => e.recipeId === recipeId && readyOf(e) === missedAt);

/** The entry a recipe's schedule is, if any: the one its cook is for, else one you missed, else the next. */
const entryOf = (
  calendar: CalendarEntry[],
  recipeId: string,
  cook: Cooking | undefined,
  now: number,
  missedAt: number | null = null,
) =>
  underWay(cook)
    ? calendar.find(
        (e) => e.recipeId === recipeId && [cook.readyAt, cook.instead].includes(readyOf(e)!),
      )
    : (missedEntry(calendar, recipeId, missedAt) ?? nextEntry(calendar, recipeId, now));

/**
 * When this recipe should be ready, its starts, and whether that's on your calendar. `missedAt`: the ready time
 * of one you missed (`missedStart`).
 */
export function useSchedule(
  recipeId: string,
  cook: Cooking | undefined,
  now: number,
  missedAt: number | null,
): Planning {
  const calendar = useMe((m) => m.calendar);
  const entry = entryOf(calendar, recipeId, cook, now, missedAt);
  const onCalendar = Boolean(entry);
  if (entry && !underWay(cook)) {
    const missed = readyOf(entry) === missedAt ? entry.id : null;
    return { readyAt: readyOf(entry), begins: entry.begins ?? undefined, onCalendar, missed };
  }
  const mine = cook?.readyAt ?? null;
  // One you didn't start in time says nothing about the next.
  const over = !underWay(cook) && mine !== null && mine <= now;
  return { readyAt: over ? null : mine, begins: cook?.begins, onCalendar, missed: null };
}

/** Moves an entry to a time: its day, the meal nearest to it, and the starts. */
function place(id: string, { readyAt, begins = {} }: Wanted) {
  const day = dayOf(new Date(readyAt));
  const meal = nearestMeal(readyAt);
  useMe.getState().planEntry(id, {
    ...{ day, meal },
    readyAt: mealAt(day, meal) === readyAt ? null : new Date(readyAt).toISOString(),
    begins: Object.keys(begins).length ? begins : null,
  });
}

/** Someone picked a time or a start: on the calendar if it's there, and else on this phone. */
export function setSchedule(
  recipe: Pick<Recipe, 'id' | 'serves'>,
  wanted: Wanted,
  missedAt: number | null = null,
) {
  const cook = useCookStore.getState().cooks[recipe.id];
  const entry = entryOf(useMe.getState().calendar, recipe.id, cook, Date.now(), missedAt);
  if (entry) place(entry.id, wanted);
  if (!entry || underWay(cook))
    updateCook(recipe.id, recipe.serves, () => ({
      ...{ readyAt: wanted.readyAt, begins: wanted.begins, instead: undefined },
    }));
}

/**
 * Puts it on your calendar for that time. One that's there already moves; one in Anytime gets its day. Only for
 * someone signed in who can watch it.
 */
export function addSchedule(recipe: Pick<Recipe, 'id'>, wanted: Wanted) {
  const { calendar, addToCalendar } = useMe.getState();
  const entry =
    nextEntry(calendar, recipe.id, Date.now()) ??
    calendar.find((e) => e.recipeId === recipe.id && e.day === null);
  place(entry?.id ?? addToCalendar(recipe.id), wanted);
}
