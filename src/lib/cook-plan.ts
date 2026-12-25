import { addDays, dateOf, dayOf, weekday, type Chapter, type Recipe } from '@/data';

import type { Cooking, Reminder } from './cooks';
import { DAWN, readyTimes, schedule, type Begins, type Progress, type Schedule } from './schedule';
import { clock } from './timers';
import { totalTime } from './timing';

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

/** Started, or any work done yet: having looked at a step isn't. */
export const underWay = (cook: Cooking | undefined): cook is Cooking =>
  Boolean(
    cook &&
    (cook.began ||
      cook.finished.length ||
      cook.timers.length ||
      Object.values(cook.rounds).some(Boolean)),
  );

/**
 * What's left of a long recipe and when. `ready`: for that time, or the first that works (null: as
 * if you start now); none: the cook's own, else as if you start now. `begins`: starts you're choosing, before the cook has them. `exact`: only for that time, or null. Null for a short recipe, or one without timing.
 */
export function planFor(
  recipe: Pick<Recipe, 'intro' | 'chapters'>,
  cook: Cooking | undefined,
  now: number,
  {
    ready,
    exact = false,
    begins = cook?.begins,
  }: { ready?: number | null; exact?: boolean; begins?: Begins } = {},
): Schedule | null {
  const { chapters } = recipe;
  if (!isLong(chapters)) return null;
  const wanted = (ready === undefined ? cook?.readyAt : ready) ?? now + totalTime(chapters)! * 1000;
  const of = {
    ...{ ready: wanted, now, first: firstStep(recipe), begins },
    done: underWay(cook) ? progressOf(cook, now) : undefined,
  };
  // Already at it late in the evening: finishing up beats waiting for morning.
  if (of.done) {
    const through = schedule(chapters, { ...of, quiet: null });
    if (through && through.ready - now < 3 * HOUR) return through;
  }
  return schedule(chapters, { ...of, exact });
}

const midnight = (day: string) => dateOf(day).setHours(0, 0, 0, 0);
/**
 * The first and last time it can be ready on a day, on the quarter hour, or null: what the pickers let you
 * choose, for the next `days`. Work it out once and ask it for each day.
 */
export function readyOn(
  recipe: Pick<Recipe, 'intro' | 'chapters'>,
  cook: Cooking | undefined,
  now: number,
  days = 62,
): (day: string) => { first: number; last: number } | null {
  const until = midnight(addDays(dayOf(new Date(now)), days));
  const times = readyTimes(recipe.chapters, {
    ...{ now, until, first: firstStep(recipe) },
    done: underWay(cook) ? progressOf(cook, now) : undefined,
  });
  return (day) => {
    // Nobody wants it ready at two in the night: what a late start could still make then isn't offered.
    const [from, to] = [midnight(day) + DAWN * HOUR, midnight(addDays(day, 1))];
    const on = times.flatMap(([a, z]) => {
      const first = Math.ceil(Math.max(a, from) / QUARTER) * QUARTER;
      const last = toQuarter(Math.min(z, to - QUARTER));
      return first <= last ? [{ first, last }] : [];
    });
    return on.length ? { first: on[0].first, last: on[on.length - 1].last } : null;
  };
}

const QUARTER = 15 * 60_000;
/** Starts are said to the quarter hour, the earlier one. */
export const toQuarter = (at: number) => Math.floor(at / QUARTER) * QUARTER;
/** When to start: a plan's first moment. */
export const startBy = ({ moments }: Schedule) => moments[0] && toQuarter(moments[0].at);

/** On the quarter hour, the next one: late by ten minutes is said as 3:30, as its picker can. */
export const nextQuarter = (at: number) =>
  Math.ceil((Math.round(at / 60_000) * 60_000) / QUARTER) * QUARTER;

type Planned = { readyAt: number; begins?: Begins };
type Steps = Pick<Recipe, 'intro' | 'chapters'>;

/**
 * Something planned and not begun: started now, when would it be ready, and how is that next to when it was
 * planned? In the same quarter hour it's on time, up to an hour later on the same day it's late, and past that
 * the start is missed (owner, 2026-12-25). Null for a recipe without a schedule.
 */
export function startedNow(recipe: Steps, { readyAt, begins }: Planned, now: number) {
  // A start you chose may have gone by.
  const plans = [{}, ...(begins ? [begins] : [])].flatMap(
    (b) => planFor(recipe, undefined, now, { ready: readyAt, begins: b }) ?? [],
  );
  if (!plans.length) return null;
  const ready = Math.min(...plans.map((p) => p.ready));
  const is =
    toQuarter(ready) <= toQuarter(readyAt)
      ? 'on time'
      : ready - readyAt <= HOUR && sameDay(ready, readyAt)
        ? 'late'
        : 'missed';
  return { ready, is } as const;
}

/** From when on it's missed, to the minute. It only gets later, so halving finds it. */
export function missedFrom(recipe: Steps, planned: Planned, start: number) {
  let [from, to] = [start, Math.max(start, planned.readyAt) + 2 * HOUR];
  while (to - from > 60_000) {
    const half = Math.floor((from + to) / 2 / 60_000) * 60_000;
    if (half <= from) break;
    if (startedNow(recipe, planned, half)?.is === 'missed') to = half;
    else from = half;
  }
  return to;
}

/** "Step 8", "Steps 5 and 6", "Steps 1 to 5", "Steps 1 to 3 and 5". */
export function stepNames(steps: number[]) {
  const runs: number[][] = [];
  for (const n of steps) {
    const run = runs[runs.length - 1];
    if (run && n === run[run.length - 1] + 1) run.push(n);
    else runs.push([n]);
  }
  const words = runs.flatMap((r) =>
    r.length > 2 ? [`${r[0]} to ${r[r.length - 1]}`] : r.map(String),
  );
  const end = words.pop();
  return `${steps.length > 1 ? 'Steps' : 'Step'} ${words.length ? `${words.join(', ')} and ${end}` : end}`;
}

/** "Sat, 12/26" (owner, 2026-12-24). */
function dated(at: number) {
  const date = new Date(at);
  return `${weekday(dayOf(date))}, ${date.getMonth() + 1}/${date.getDate()}`;
}
/** "tomorrow" when it is (owner, 2026-12-24), else "Sat, 12/26". In a sentence; `dayHeading` stands alone. */
export const dayName = (at: number, now = Date.now()) =>
  dayOf(new Date(at)) === addDays(dayOf(new Date(now)), 1) ? 'tomorrow' : dated(at);
/** "tomorrow", "on Sat, 12/26". */
export const onDate = (at: number, now: number) => {
  const day = dayName(at, now);
  return day === 'tomorrow' ? day : `on ${day}`;
};
/** "Today", "Tomorrow", "Sat, 12/26". */
export function dayHeading(at: number, now = Date.now()) {
  if (sameDay(at, now)) return 'Today';
  return dayName(at, now) === 'tomorrow' ? 'Tomorrow' : dated(at);
}
export const sameDay = (a: number, b: number) => dayOf(new Date(a)) === dayOf(new Date(b));
/** "7:00 PM" on the day it is `now`, "tomorrow at 7:00 PM", "Sat, 12/26, 7:00 PM". */
export function dayAndTime(at: number, now: number) {
  if (sameDay(at, now)) return clock(at);
  const day = dayName(at, now);
  return `${day}${day === 'tomorrow' ? ' at' : ','} ${clock(at)}`;
}
/** After "Ready": "at 7:00 PM", "tomorrow at 7:00 PM", "Sat, 12/26, 7:00 PM". */
export const when = (at: number, now: number) =>
  `${sameDay(at, now) ? 'at ' : ''}${dayAndTime(at, now)}`;

/**
 * What the phone should remind you of: starting. Once you have, cook mode's own timers say when a rest
 * is over.
 */
export function remindersOf(recipe: Recipe, cook: Cooking | undefined, plan: Schedule): Reminder[] {
  const [first] = plan.moments;
  if (underWay(cook) || !first) return [];
  return [
    {
      ...{ step: first.step, at: startBy(plan), title: 'Time to start' },
      body: `${recipe.title}, ready by ${dayAndTime(plan.ready, first.at)}`,
    },
  ];
}
