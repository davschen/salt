import { NOT_BEGUN, type Cooking, type CookTimer, type Reminder } from './cooks';
import { isMissed, startsLeft, type Start } from './starts';

const HOUR = 3_600_000;

/** The cook the Continue bar is about, and its timer or reminder when that's what matters. */
export type BarCook = {
  recipeId: string;
  cook: Cooking;
  timer?: CookTimer;
  /** Something planned, not begun: `readyAt` is the time it's for. */
  reminder?: Reminder & { readyAt?: number };
  /** Too late to start that: it needs a new time. */
  missed?: boolean;
};

/**
 * Which cook to continue: the timer or scheduled step that's due or comes soonest, if that's
 * within the hour, else the cook you last had open, for three hours. A longer wait (dough
 * overnight) doesn't hold the bar the whole time: it comes back for the last hour. A planned start you
 * missed comes after all of those, until the day it was for is over. Null: no bar.
 */
export function barCook(
  cooks: Record<string, Cooking>,
  now: number,
  starts: Start[] = [],
  ended: Record<string, number> = {},
): BarCook | null {
  const all = Object.entries(cooks).map(([recipeId, cook]) => ({ recipeId, cook }));
  const planned = startsLeft(cooks, starts, ended).map(({ recipeId, missedFrom, ...reminder }) => ({
    ...{ recipeId, cook: cooks[recipeId] ?? NOT_BEGUN, reminder, at: reminder.at },
    ...{ over: missedFrom, missed: isMissed({ missedFrom, readyAt: reminder.readyAt }, now) },
  }));
  const due = [
    ...all.flatMap((c) =>
      c.cook.timers
        .filter((t) => t.paused === undefined)
        .map((timer) => ({ ...c, timer, at: timer.endsAt })),
    ),
    ...planned.filter((p) => !p.missed),
  ]
    // One that came hours ago was left behind; a planned start holds until it's missed.
    .filter(
      (d) => d.at - now <= HOUR && now - d.at < ('over' in d && d.over ? d.over - d.at : 3 * HOUR),
    )
    .sort((a, b) => a.at - b.at);
  const late = planned.filter((p) => p.missed).sort((a, b) => a.at - b.at);
  const recent = all
    .filter(({ cook }) => cook.step !== null && now - cook.at < 3 * HOUR)
    // Only looked at: what it's planned for says more.
    .filter(({ recipeId }) => !late.some((p) => p.recipeId === recipeId))
    .sort((a, b) => b.cook.at - a.cook.at);
  return due[0] ?? recent[0] ?? late[0] ?? null;
}
