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
 * One whose start you missed proposes the next day that can have it at the same time, and saves nothing until
 * you say so. `at it`: in the steps already, where nothing is taken away from you.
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
  /** The next day it can be ready at the same time, else as near to that as it gets. */
  const again = (at: number) => {
    const day = limits.find((l) => {
      const same = momentOn(l.day, minutesOf(at));
      return same > at && same >= l.first && same <= l.last;
    });
    return momentOn(day?.day ?? addDays(dayOf(new Date(at)), 1), minutesOf(at));
  };
  const wanted = readyAt === null ? dinner() : missed ? again(readyAt) : readyAt;
  const ready = cooks ? wanted : fit(wanted);
  const save = (to: Parameters<typeof setSchedule>[1]) => setSchedule(recipe, to, missedAt);
  const plan = long ? planFor(recipe, cooking, now, { ready, begins }) : null;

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
    /** The time you missed the start for: it waits for a new one, and the steps are closed until then. */
    missed: missed ? readyAt : null,
    /** To the time that's proposed. */
    move: () => save({ readyAt: ready, begins }),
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
      const planned = missed ? readyAt! : ready;
      const next =
        planFor(recipe, begun, now, { ready: planned, exact: true }) ??
        planFor(recipe, begun, now, { ready: now });
      if (!next) return;
      const other = Math.abs(next.ready - planned) >= 60_000;
      updateCook(recipe.id, recipe.serves, () => ({
        ...{ began: true, readyAt: next.ready, begins: undefined },
        instead: other ? planned : undefined,
      }));
    },
  };
}
export type Ready = ReturnType<typeof useReady>;
