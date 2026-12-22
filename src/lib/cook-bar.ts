import { create } from 'zustand';

import type { Cooking, CookTimer } from './cooks';
import { left } from './timers';

const HOUR = 3_600_000;

/** The cook the Continue bar is about, and its timer when that's what matters. */
export type BarCook = { recipeId: string; cook: Cooking; timer?: CookTimer };

/**
 * Which cook to continue: the timer that's done or ends soonest, if that's within the hour, else
 * the cook you last had open, for three hours. A longer wait (dough overnight) doesn't hold the
 * bar the whole time: it comes back for the last hour. Null: no bar.
 */
export function barCook(cooks: Record<string, Cooking>, now: number): BarCook | null {
  const started = Object.entries(cooks)
    .filter(([, cook]) => cook.step !== null)
    .map(([recipeId, cook]) => ({ recipeId, cook }));
  const timed = started
    .flatMap((c) => c.cook.timers.map((timer) => ({ ...c, timer })))
    // One that ended hours ago was left behind.
    .filter(
      ({ timer }) =>
        timer.paused === undefined && left(timer, now) <= HOUR && left(timer, now) > -3 * HOUR,
    )
    .sort((a, b) => a.timer.endsAt - b.timer.endsAt);
  const recent = started
    .filter(({ cook }) => now - cook.at < 3 * HOUR)
    .sort((a, b) => b.cook.at - a.cook.at);
  return timed[0] ?? recent[0] ?? null;
}

/** Whether the bar shows, so the pages under it leave room at the bottom. */
export const useCookBar = create<{ shown: boolean }>()(() => ({ shown: false }));
