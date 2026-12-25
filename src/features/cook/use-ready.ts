import { useMemo } from 'react';

import { addDays, dayOf, type Recipe } from '@/data';
import { isLong, nextQuarter, planFor, readyOn, underWay } from '@/lib/cook-plan';
import { addSchedule, setSchedule, useSchedule } from '@/lib/cook-schedule';
import { NOT_BEGUN, updateCook, type Cooking } from '@/lib/cooks';
import { mealAt, momentOn } from '@/lib/meals';
import { useMissed } from '@/lib/starts';

/** How far ahead it can be ready. */
const DAYS = 62;

const minutesOf = (at: number) => new Date(at).getHours() * 60 + new Date(at).getMinutes();
/** The nearest there is. */
export const inside = (at: number, first: number, last: number) =>
  Math.max(first, Math.min(last, at));

/**
 * When a long recipe should be ready, and the starts you chose, wherever that's kept (`cook-schedule.ts`): on
 * your calendar, else on this phone, else it's the first dinner it can make. Changing it saves it there at once.
 * One whose start you missed has no plan until it has another time. `at it`: in the steps already, where nothing is taken away from you.
 */
export function useReady(recipe: Recipe, cooking: Cooking | undefined, now: number, atIt = false) {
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

  const late = useMissed(recipe.id, now);
  const missedAt = atIt ? null : late;
  const { readyAt, begins, onCalendar, missed } = useSchedule(recipe.id, cooking, now, missedAt);
  const cooks = underWay(cooking);
  const dinner = () => {
    const on = limits
      .map((l) => ({ ...l, at: mealAt(l.day, 'dinner') }))
      .find((l) => l.at >= l.first && l.at <= l.last);
    return on?.at ?? limits[0]?.first ?? now;
  };
  const wanted = readyAt ?? dinner();
  const ready = cooks || missed ? wanted : fit(wanted);
  const save = (to: Parameters<typeof setSchedule>[1]) => setSchedule(recipe, to, missedAt);
  const plan = long && !missed ? planFor(recipe, cooking, now, { ready, begins }) : null;

  return {
    plan,
    /** The first and last time there is on each day it can be ready. Only at night: just that one. */
    limits:
      limits.length || !plan
        ? limits
        : [{ day: dayOf(new Date(plan.ready)), first: plan.ready, last: plan.ready }],
    /** For the pickers: when it will be ready, which can be later than you wanted. */
    ready: nextQuarter(plan?.ready ?? ready),
    /** The time it was planned for, when you started at another. */
    instead: cooking?.instead ?? (cooks ? wanted : undefined),
    onCalendar,
    /** The entry whose start you missed: it waits for a new time, and the steps are closed until then. */
    missed,
    begins,
    pick: (at: number) => save({ readyAt: fit(at), begins }),
    /** A day: at the same time, or the nearest that works. */
    pickDay: (at: number) =>
      save({
        readyAt: fit(momentOn(dayOf(new Date(at)), minutesOf(ready))),
        begins,
      }),
    begin: (step: number, at: number) =>
      save({ readyAt: ready, begins: { ...begins, [step]: minutesOf(at) } }),
    /** On your calendar at this day and time: the one in Anytime gets its day, else it's a new one. */
    add: () => addSchedule(recipe, { readyAt: ready, begins }),
    /** From now: the same time ready if its rests can stretch to it, else as soon as it can be. */
    startNow: () => {
      const begun: Cooking = { ...(cooking ?? NOT_BEGUN), began: true };
      const next =
        planFor(recipe, begun, now, { ready, exact: true }) ??
        planFor(recipe, begun, now, { ready: now });
      if (!next) return;
      const other = Math.abs(next.ready - ready) >= 60_000;
      updateCook(recipe.id, recipe.serves, () => ({
        ...{ began: true, readyAt: next.ready, begins: undefined },
        instead: other ? ready : undefined,
      }));
    },
  };
}
export type Ready = ReturnType<typeof useReady>;
