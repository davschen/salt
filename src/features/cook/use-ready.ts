import { useMemo } from 'react';

import { addDays, dayOf, useMe, type Recipe } from '@/data';
import { isLong, planFor, readyOn, startBy, underWay } from '@/lib/cook-plan';
import { updateCook, type Cooking } from '@/lib/cooks';
import { mealAt, momentOn, nearestMeal, readyOf } from '@/lib/meals';
import type { Begins } from '@/lib/schedule';

/** How far ahead it can be ready. */
const DAYS = 62;

const minutesOf = (at: number) => new Date(at).getHours() * 60 + new Date(at).getMinutes();
/** The nearest there is. */
export const inside = (at: number, first: number, last: number) =>
  Math.max(first, Math.min(last, at));

/**
 * When a long recipe should be ready, and the starts you chose, wherever that's kept: its entry on your calendar
 * says it, else what you picked here before (on this phone), else it's the first dinner it can make. Changing it
 * saves it there at once. (Backend is making the entry the one place for both: this hook is what changes then.)
 */
export function useReady(recipe: Recipe, cooking: Cooking | undefined, now: number) {
  const calendar = useMe((m) => m.calendar);
  const today = dayOf(new Date(now));
  const long = isLong(recipe.chapters);
  // Two months of plans: only when something they're made from changes.
  const limits = useMemo(() => {
    if (!long) return [];
    const on = readyOn(recipe, cooking, now, DAYS);
    return Array.from({ length: DAYS }, (_, i) => addDays(today, i)).flatMap((day) => {
      const times = on(day);
      return times ? [{ day, ...times }] : [];
    });
  }, [recipe, cooking, now, today, long]);
  /** The nearest that works: on that day, else on the next one it can be ready. */
  const fit = (at: number) => {
    const day = dayOf(new Date(at));
    const there = limits.find((l) => l.day >= day) ?? limits.at(-1);
    return there ? inside(momentOn(there.day, minutesOf(at)), there.first, there.last) : at;
  };

  const mine = calendar.filter((e) => e.recipeId === recipe.id);
  /** The next time it's on your calendar, if that isn't over. */
  const entry = mine
    .map((e) => ({ id: e.id, at: readyOf(e) }))
    .filter((e): e is { id: string; at: number } => e.at !== null && e.at > now)
    .sort((a, b) => a.at - b.at)[0];
  const cooks = Boolean(underWay(cooking));
  const kept = cooking?.readyAt && (cooks || cooking.readyAt > now) ? cooking.readyAt : undefined;
  const started = cooks || (cooking?.step ?? null) !== null;
  const dinner = () => {
    const on = limits
      .map((l) => ({ ...l, at: mealAt(l.day, 'dinner') }))
      .find((l) => l.at >= l.first && l.at <= l.last);
    return on?.at ?? limits[0]?.first ?? now;
  };
  // Starting doesn't move the entry: once you cook, it's the cook's own time.
  const wanted = (started ? (kept ?? entry?.at) : (entry?.at ?? kept)) ?? dinner();
  const ready = cooks ? wanted : fit(wanted);
  const begins = cooking?.begins;
  const plan = long ? planFor(recipe, cooking, now, { ready, begins }) : null;

  const keep = (change: Partial<Cooking>) => updateCook(recipe.id, recipe.serves, () => change);
  const plans = (id: string, at: number) =>
    useMe.getState().planEntry(id, {
      ...{ day: dayOf(new Date(at)), meal: nearestMeal(at), readyAt: new Date(at).toISOString() },
    });
  return {
    plan,
    /** The first and last time there is on each day it can be ready. */
    limits,
    /** For the pickers: when it will be ready, which can be later than you wanted. */
    ready: plan?.ready ?? ready,
    /** The time it was planned for, when you started at another. */
    instead: cooking?.instead ?? (cooks ? wanted : undefined),
    onCalendar: Boolean(entry),
    pick: (at: number) => {
      const next = fit(at);
      keep({ readyAt: next, instead: undefined });
      if (entry) plans(entry.id, next);
    },
    /** A day: at the same time, or the nearest that works. */
    pickDay: (at: number) => {
      const next = fit(momentOn(dayOf(new Date(at)), minutesOf(ready)));
      keep({ readyAt: next, instead: undefined });
      if (entry) plans(entry.id, next);
    },
    begin: (step: number, at: number) =>
      keep({ readyAt: ready, begins: { ...begins, [step]: minutesOf(at) } }),
    /** On your calendar at this day and time: the one in Anytime gets its day, else it's a new one. */
    add: () => {
      const anytime = mine.find((e) => e.day === null);
      plans(anytime?.id ?? useMe.getState().addToCalendar(recipe.id), ready);
      // Asked to be reminded: cook mode fills it in.
      keep({ readyAt: ready, reminders: [] });
    },
    /**
     * From now: the same time ready if its rests can stretch to it, else as soon as it can be.
     */
    startNow: () => {
      const [first] = plan?.parts ?? [];
      const at = Math.min(...(first?.choices ?? [Infinity]));
      const from: Begins | undefined = first && { ...begins, [first.step]: minutesOf(now) };
      const stretched = from && planFor(recipe, cooking, now, { ready, begins: from });
      const same = stretched && at <= now + QUARTER && (startBy(stretched) ?? Infinity) <= now;
      const soon = planFor(recipe, undefined, now, { ready: now, begins: {} });
      const next = same ? stretched : soon;
      if (!next) return;
      const other = Math.abs(next.ready - ready) >= 60_000;
      keep({
        ...{ readyAt: next.ready, begins: same ? from : undefined },
        ...{ instead: other ? ready : undefined, reminders: undefined },
      });
    },
  };
}
const QUARTER = 15 * 60_000;
export type Ready = ReturnType<typeof useReady>;
