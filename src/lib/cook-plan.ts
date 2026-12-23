import { dayOf, daysBetween, shortDate, weekday, type Chapter, type Recipe } from '@/data';

import { chapters as parts } from './chapters';
import type { Cooking, Reminder } from './cooks';
import {
  QUIET,
  quietBetween,
  schedule,
  type Moment,
  type Progress,
  type Schedule,
} from './schedule';
import { canStart, clock } from './timers';
import { repeats, totalTime } from './timing';

/** A recipe's schedule for one cook, and how to say it. The sums are in `schedule.ts`. */

const HOUR = 3_600_000;

/** Where the steps begin: after the intro, unless that's all there is. */
export const firstStep = ({ intro, chapters }: Pick<Recipe, 'intro' | 'chapters'>) =>
  intro && chapters.length > 1 ? 1 : 0;

/** Whether a recipe is long enough for clock times to help. */
export const isLong = (chapters: Chapter[]) => (totalTime(chapters) ?? 0) > 2 * 3600;

const progressOf = (cook: Cooking, now: number): Progress => ({
  finished: cook.finished,
  rounds: cook.rounds,
  waiting: Object.fromEntries(
    cook.timers.map((t) => [
      t.step,
      t.paused === undefined ? t.endsAt - t.total : now - (t.total - t.paused),
    ]),
  ),
});

/** Any work done yet: having looked at a step isn't. */
export const underWay = (cook: Cooking | undefined): cook is Cooking =>
  Boolean(
    cook &&
    (cook.finished.length || cook.timers.length || Object.values(cook.rounds).some(Boolean)),
  );

/**
 * What's left of a long recipe and when. `ready`: for that time, or the first that works; none:
 * the cook's own, else as if you start now. `exact`:
 * only with these pins at that time, or null. Null for a short recipe, or one without timing.
 */
export function planFor(
  recipe: Pick<Recipe, 'intro' | 'chapters'>,
  cook: Cooking | undefined,
  now: number,
  {
    ready,
    pins = cook?.pins,
    exact = false,
  }: { ready?: number; pins?: Record<string, number>; exact?: boolean } = {},
): Schedule | null {
  const { chapters } = recipe;
  if (!isLong(chapters)) return null;
  const wanted = ready ?? cook?.readyAt ?? now + totalTime(chapters)! * 1000;
  const of = {
    ...{ ready: wanted, now, first: firstStep(recipe) },
    done: underWay(cook) ? progressOf(cook, now) : undefined,
  };
  // Already at it late in the evening: finishing up beats waiting for morning.
  if (of.done) {
    const through = schedule(chapters, { ...of, quiet: null });
    if (through && through.ready - now < 3 * HOUR) return through;
  }
  // Times moved by hand hold as long as they can still be kept.
  const kept = pins && schedule(chapters, { ...of, pins, exact: true });
  return kept || (exact ? null : schedule(chapters, of));
}

/** Whether to agree on a schedule before starting: from now, it runs into the night. */
export const needsSchedule = (cook: Cooking | undefined, plan: Schedule | null, now: number) =>
  Boolean(
    plan && !cook?.reminders && !underWay(cook) && quietBetween(now, plan.ready, QUIET).length,
  );

/** "Mix dough", "Fold dough 2 of 4"; a step without timing is just "Step 4". */
export function momentName(
  recipe: Pick<Recipe, 'intro' | 'chapters'>,
  m: Pick<Moment, 'step' | 'round'>,
) {
  const timing = recipe.chapters[m.step]?.timing;
  if (!timing) return `Step ${m.step - firstStep(recipe) + 1}`;
  const of = repeats(timing);
  const name = `${timing.verb} ${timing.label.toLowerCase()}`;
  return of > 1 ? `${name} ${m.round + 1} of ${of}` : name;
}

/** "7:00 PM" today, "Sat 7:00 PM" this week, "Sat, Jan 2, 7:00 PM" after that. */
export function dayAndTime(at: number, now: number) {
  const day = dayOf(new Date(at));
  const away = daysBetween(dayOf(new Date(now)), day);
  if (away === 0) return clock(at);
  return Math.abs(away) < 7 ? `${weekday(day)} ${clock(at)}` : `${shortDate(day)}, ${clock(at)}`;
}

/**
 * What the phone should remind you of: work that can start once its time comes. What follows a
 * wait isn't here; that wait's own timer says so.
 */
export function remindersOf(recipe: Recipe, cook: Cooking | undefined, plan: Schedule): Reminder[] {
  const first = firstStep(recipe);
  const names = parts(
    recipe.chapters.map((c) => c.start),
    recipe.media.duration,
    recipe.intro,
  );
  const next = new Map<number, Moment>();
  for (const m of plan.moments) if (!next.has(m.step)) next.set(m.step, m);
  return [...next.values()]
    .filter(
      (m) =>
        recipe.chapters[m.step].timing &&
        !cook?.timers.some((t) => t.step === m.step) &&
        canStart(recipe.chapters, m.step, cook?.finished ?? [], first),
    )
    .map((m) => ({
      step: m.step,
      at: m.at,
      title: momentName(recipe, m),
      body: `${recipe.title}, ${names[m.step].name.toLowerCase()}`,
    }));
}
