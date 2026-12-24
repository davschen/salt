import { NOT_BEGUN, type Cooking, type CookTimer, type Reminder } from './cooks';
import { startsLeft, type Start } from './starts';

const HOUR = 3_600_000;

/** The cook the Continue bar is about, and its timer or reminder when that's what matters. */
export type BarCook = {
  recipeId: string;
  cook: Cooking;
  timer?: CookTimer;
  reminder?: Reminder;
};

/**
 * Which cook to continue: the timer or scheduled step that's due or comes soonest, if that's
 * within the hour, else the cook you last had open, for three hours. A longer wait (dough
 * overnight) doesn't hold the bar the whole time: it comes back for the last hour. Null: no bar.
 */
export function barCook(
  cooks: Record<string, Cooking>,
  now: number,
  starts: Start[] = [],
): BarCook | null {
  const all = Object.entries(cooks).map(([recipeId, cook]) => ({ recipeId, cook }));
  const due = [
    ...all.flatMap((c) =>
      c.cook.timers
        .filter((t) => t.paused === undefined)
        .map((timer) => ({ ...c, timer, at: timer.endsAt })),
    ),
    ...startsLeft(cooks, starts).map(({ recipeId, ...reminder }) => ({
      ...{ recipeId, cook: cooks[recipeId] ?? NOT_BEGUN, reminder, at: reminder.at },
    })),
  ]
    // One that came hours ago was left behind.
    .filter(({ at }) => at - now <= HOUR && at - now > -3 * HOUR)
    .sort((a, b) => a.at - b.at);
  const recent = all
    .filter(({ cook }) => cook.step !== null && now - cook.at < 3 * HOUR)
    .sort((a, b) => b.cook.at - a.cook.at);
  return due[0] ?? recent[0] ?? null;
}
