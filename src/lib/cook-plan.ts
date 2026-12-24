import { dayOf, daysBetween, shortDate, weekday, type Chapter, type Recipe } from '@/data';

import type { Cooking, Reminder } from './cooks';
import { QUIET, quietBetween, schedule, type Progress, type Schedule } from './schedule';
import { clock } from './timers';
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
 * the cook's own, else as if you start now. `exact`: only for that time, or null. Null for a short recipe, or one without timing.
 */
export function planFor(
  recipe: Pick<Recipe, 'intro' | 'chapters'>,
  cook: Cooking | undefined,
  now: number,
  { ready, exact = false }: { ready?: number; exact?: boolean } = {},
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
  return schedule(chapters, { ...of, exact });
}

/** Whether to agree on a schedule before starting: from now, it runs into the night. */
export const needsSchedule = (cook: Cooking | undefined, plan: Schedule | null, now: number) =>
  Boolean(
    plan && !cook?.reminders && !underWay(cook) && quietBetween(now, plan.ready, QUIET).length,
  );

const QUARTER = 15 * 60_000;
/** When to start: a plan's first moment, rounded down to a quarter of an hour. */
export const startBy = ({ moments }: Schedule) =>
  moments[0] && Math.floor(moments[0].at / QUARTER) * QUARTER;

/** On the heat, or in your hands for all of it (kneading). */
const HEAT =
  /\b(bak|roast|simmer|boil|fry|fried|brais|steam|grill|toast|sear|cook|poach|reduc|broil|saut|stew|confit|render|blanch|caramel|sous|(pre-?)?heat|microwav|smok|brown|scald|melt|air.?fr|knead|whip|whisk|beat|stir|churn)/i;
/** These only say where it goes: the step's words say what happens there. */
const PLACED = /^(put|place|set|leave|transfer|slide|cover|return)\b/i;
const COLD =
  /\b(rest|rise|rising|proof|prov|chill|marinat|soak|dry|cool|freez|sit|fridge|refrigerat|overnight)/i;
/** Whether something is on the heat during a step's waits. When it isn't clear, it rests. */
const cooks = ({ timing, text }: Chapter) => {
  const verb = timing?.verb ?? '';
  return PLACED.test(verb) ? HEAT.test(text) && !COLD.test(text) : HEAT.test(verb);
};
/** To 5 minutes, and to half hours above 3 hours. */
const about = (seconds: number) => {
  const step = seconds > 3 * 3600 ? 1800 : 300;
  return seconds ? Math.max(step, Math.round(seconds / step) * step) : 0;
};
/**
 * How long a recipe takes, in seconds: resting (every wait where nothing cooks) and cooking (the
 * work, and what's on the heat).
 */
export function timesOf(chapters: Chapter[]) {
  let [resting, cooking] = [0, 0];
  for (const chapter of chapters) {
    const { timing } = chapter;
    if (!timing) continue;
    const waits = timing.rounds.reduce((sum, r) => sum + r.wait, 0);
    cooking += timing.handsOn * repeats(timing);
    if (cooks(chapter)) cooking += waits;
    else resting += waits;
  }
  return { resting: about(resting), cooking: about(cooking) };
}

/** "7:00 PM" today, "Sat 7:00 PM" this week, "Sat, Jan 2, 7:00 PM" after that. */
export function dayAndTime(at: number, now: number) {
  const day = dayOf(new Date(at));
  const away = daysBetween(dayOf(new Date(now)), day);
  if (away === 0) return clock(at);
  return Math.abs(away) < 7 ? `${weekday(day)} ${clock(at)}` : `${shortDate(day)}, ${clock(at)}`;
}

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
