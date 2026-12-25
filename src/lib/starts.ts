import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { useMe } from '@/data';

import { remindersOf, underWay } from './cook-plan';
import { nextEntry, setSchedule } from './cook-schedule';
import { useCooksReady, useCookStore, type Cooking, type Reminder } from './cooks';
import { readyOf } from './meals';
import { usePlanned } from './planned';

/** When to start what's on your calendar, for each planned recipe that takes a schedule. */
export type Start = Reminder & {
  recipeId: string;
  /** When it should be ready: which cook it belongs to. */
  readyAt: number;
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

/** Follows the calendar: planned, moved or taken off, the reminder goes along. Mounted once. */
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

  const now = JSON.stringify(
    planned.flatMap((e) =>
      e.plan
        ? remindersOf(e.recipe, undefined, e.plan).map((r): Start => ({
            ...{ ...r, recipeId: e.recipeId, readyAt: readyOf(e)! },
          }))
        : [],
    ),
  );
  useEffect(() => {
    if (read && loaded) useStarts.setState({ starts: JSON.parse(now) as Start[] });
  }, [read, loaded, now]);
}

/** What still wants starting. Once you're at it, cook mode's timers take over. */
export function startsLeft(
  cooks: Record<string, Cooking>,
  starts: Start[],
): (Reminder & { recipeId: string })[] {
  const planned = starts.filter(({ recipeId, readyAt }) => {
    const cook = cooks[recipeId];
    if (!underWay(cook)) return true;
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
