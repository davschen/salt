import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { addDays, dayOf, useMe } from '@/data';

import { useCalendarFlow } from './calendar-flow';
import { missedFrom, remindersOf, underWay } from './cook-plan';
import { missedEntry, nextEntry, setSchedule } from './cook-schedule';
import { useCooksReady, useCookStore, type Cooking, type Reminder } from './cooks';
import { readyOf } from './meals';
import { usePlanned } from './planned';

/** When to start what's on your calendar, for each planned recipe that takes a schedule. */
export type Start = Reminder & {
  recipeId: string;
  /** When it should be ready: which cook it belongs to. */
  readyAt: number;
  /** From then on it's too late for that (`startedNow`). Not there in one kept from before 2026-12-25. */
  missedFrom?: number;
};

/** Kept on the phone, so that opening the app without a connection doesn't take the reminders away. */
export const useStarts = create<{ starts: Start[] }>()(
  persist(() => ({ starts: [] as Start[] }), {
    name: 'salt.starts',
    storage: createJSONStorage(() => AsyncStorage),
  }),
);

/** Whether they've been read from the phone: a reminder can be what opens the app. */
export const useStartsReady = () =>
  useSyncExternalStore(
    (changed) => useStarts.persist.onFinishHydration(changed),
    () => useStarts.persist.hasHydrated(),
  );

/** The day it is, also with the app open past midnight. */
function useToday() {
  const [today, setToday] = useState(() => dayOf(new Date()));
  useEffect(() => {
    const id = setInterval(() => setToday(dayOf(new Date())), 5 * 60_000);
    return () => clearInterval(id);
  }, []);
  return today;
}

/**
 * Follows the calendar: planned, moved or taken off, the reminder goes along. Mounted once. True once they're
 * the calendar's as it is now, not what the phone had kept.
 */
export function useKeepStarts() {
  const read = useMe((m) => m.calendarRead);
  const calendar = useMe((m) => m.calendar);
  const cooks = useCooksReady();
  const { planned, loaded } = usePlanned();

  // A schedule agreed on before it was the calendar's keeps its time.
  useEffect(() => {
    if (!read || !cooks) return;
    for (const [id, cook] of Object.entries(useCookStore.getState().cooks)) {
      if (!cook.agreed) continue;
      const { readyAt, begins, serves } = cook;
      const now = Date.now();
      const moves = nextEntry(calendar, id, now) && !underWay(cook) && readyAt && readyAt > now;
      if (moves) setSchedule({ id, serves }, { readyAt, begins });
      useCookStore.setState((s) => ({
        cooks: { ...s.cooks, [id]: { ...s.cooks[id], agreed: undefined } },
      }));
    }
  }, [read, cooks, calendar]);

  const today = useToday();
  const now = useMemo(
    () =>
      JSON.stringify(
        planned.flatMap((e) => {
          const readyAt = readyOf(e);
          // A day that's over has nothing to say any more.
          if (!e.plan || readyAt === null || dayOf(new Date(readyAt)) < today) return [];
          const wanted = { readyAt, begins: e.begins ?? undefined };
          return remindersOf(e.recipe, undefined, e.plan).map((r): Start => ({
            ...{ ...r, recipeId: e.recipeId, readyAt },
            // Only for what starts soon: it takes a while to work out.
            ...(dayOf(new Date(r.at)) <= addDays(today, 1)
              ? { missedFrom: missedFrom(e.recipe, wanted, r.at) }
              : {}),
          }));
        }),
      ),
    [planned, today],
  );
  useEffect(() => {
    if (read && loaded) useStarts.setState({ starts: JSON.parse(now) as Start[] });
  }, [read, loaded, now]);
  return read && loaded;
}

/** What still wants starting. Once you're at it, cook mode's timers take over. */
export function startsLeft(
  cooks: Record<string, Cooking>,
  starts: Start[],
  ended: Record<string, number> = {},
): (Reminder & { recipeId: string; readyAt?: number; missedFrom?: number })[] {
  const planned = starts.filter(({ recipeId, at, readyAt }) => {
    const cook = cooks[recipeId];
    // Finished or stopped since it should have been started: that was it.
    if (!underWay(cook)) return at > (ended[recipeId] ?? 0);
    // Also the one you started now instead of.
    return readyAt > Math.max(cook.readyAt ?? Infinity, cook.instead ?? 0);
  });
  // Agreed on before the calendar had them, and not on it.
  const own = Object.entries(cooks).flatMap(([recipeId, cook]) => {
    const { reminders = [] } = cook;
    const over = underWay(cook) || starts.some((s) => s.recipeId === recipeId);
    return over ? [] : reminders.map((r) => ({ ...r, recipeId }));
  });
  return [...planned, ...own];
}

/** One you missed, still without a new time: until the day it was for is over. */
export const isMissed = (s: { readyAt?: number; missedFrom?: number }, now: number) =>
  s.missedFrom !== undefined &&
  now >= s.missedFrom &&
  dayOf(new Date(now)) <= dayOf(new Date(s.readyAt!));

type Cooks = Pick<ReturnType<typeof useCookStore.getState>, 'cooks' | 'ended'>;
const missedOf = (recipeId: string, starts: Start[], { cooks, ended }: Cooks, now: number) =>
  startsLeft(cooks, starts, ended).find((s) => s.recipeId === recipeId && isMissed(s, now))
    ?.readyAt ?? null;

/** When this recipe should have been ready, if you missed its start. */
export function useMissed(recipeId: string, now: number): number | null {
  const starts = useStarts((s) => s.starts);
  return missedOf(recipeId, starts, useCookStore(), now);
}

/**
 * You missed its start: the calendar's drawer, right over the page you're on, for another day (owner, 2026-12-29).
 * False: you didn't, or it isn't on the calendar any more.
 */
export function openMissed(recipeId: string) {
  const { starts } = useStarts.getState();
  const at = missedOf(recipeId, starts, useCookStore.getState(), Date.now());
  const entry = missedEntry(useMe.getState().calendar, recipeId, at);
  if (entry) useCalendarFlow.getState().openDrawer(entry.id);
  return Boolean(entry);
}
