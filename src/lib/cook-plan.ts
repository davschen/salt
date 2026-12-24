import { dayOf, weekday, type Chapter, type Recipe } from '@/data';

import type { Cooking, Reminder } from './cooks';
import {
  QUIET,
  quietBetween,
  REST,
  schedule,
  type Moment,
  type Progress,
  type Schedule,
} from './schedule';
import { clock } from './timers';
import { comesBack, cooks, duration, totalTime } from './timing';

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

/** When a night's rest that begins with a step is over: at the next work in the plan, or else when it's ready. */
export function nightOver({ moments, ready }: Schedule, step: number) {
  const next = moments[moments.findLastIndex((m) => m.step === step) + 1];
  return Math.floor((next?.at ?? ready) / QUARTER) * QUARTER;
}

const FIVE = 5 * 60_000;
const toFive = (at: number) => Math.round(at / FIVE) * FIVE;

/** Part of a plan, from when to when: a stretch of cooking, or a rest between two. */
export type Stretch = {
  from: number;
  to: number;
  /** What you cook: step numbers as you read them. None: it rests. */
  steps?: number[];
  /** How often something is done again: "a fold every 45 min". */
  again?: string;
  /** How long it cooks is partly our guess. */
  about?: boolean;
  /** A rest until the next day. */
  overnight?: boolean;
};

/**
 * A plan as you'd tell it: cook, rest, cook, until it's served, each to five minutes. Something done
 * again and again (folds) is one stretch from its first time to its last; `again` says how often.
 */
export function stretchesOf(recipe: Pick<Recipe, 'intro' | 'chapters'>, plan: Schedule): Stretch[] {
  const { chapters } = recipe;
  const { moments, ready } = plan;
  const first = firstStep(recipe);
  if (!moments.length) return [];
  const roundOf = (m: Moment) => chapters[m.step].timing?.rounds[m.round];
  const busy: (Stretch & { steps: number[] })[] = [];
  for (const step of new Set(moments.map((m) => m.step))) {
    const chapter = chapters[step];
    const { timing } = chapter;
    const all = moments.filter((m) => m.step === step);
    const over = (m: Moment) => {
      const wait = roundOf(m)?.overnight || !cooks(chapter) ? 0 : (roundOf(m)?.wait ?? 0);
      return m.at + m.hands + (wait + (timing?.about ?? 0)) * 1000;
    };
    const of = { steps: [step - first + 1], about: Boolean(timing?.about) };
    if (timing && all.length > 1 && comesBack(timing)) {
      const [{ wait }] = timing.rounds;
      const verb = timing.verb.toLowerCase();
      const again = wait
        ? `${/^[aeiou]/.test(verb) ? 'an' : 'a'} ${verb} every ${duration(wait)}`
        : undefined;
      busy.push({ from: all[0].at, to: over(all[all.length - 1]), again, ...of });
      continue;
    }
    // Only a wait, with nothing to do for it: that's the rest itself.
    const waits = timing?.rounds.some((r) => r.wait) && !timing.handsOn && !cooks(chapter);
    if (!waits) busy.push(...all.map((m) => ({ from: m.at, to: over(m), ...of })));
  }

  const windows: typeof busy = [];
  for (const b of busy.sort((x, y) => x.from - y.from)) {
    const last = windows[windows.length - 1];
    if (!last || b.from - last.to >= REST) windows.push({ ...b });
    else {
      last.to = Math.max(last.to, b.to);
      last.steps = [...new Set([...last.steps, ...b.steps])].sort((x, y) => x - y);
      last.again ??= b.again;
      last.about ||= b.about;
    }
  }
  const found: Stretch[] = [];
  /** Where the last stretch ended. */
  let at = startBy(plan)!;
  const restUntil = (to: number) => {
    const night = (m: Moment) => roundOf(m)?.overnight && m.at < to && m.at + m.hands >= at - FIVE;
    found.push({ from: at, to, overnight: moments.some(night) });
  };
  for (const [i, { from, to, ...of }] of windows.entries()) {
    // Between two there's always a rest; before the first only when the recipe begins with one.
    const begins = i || from - at >= REST ? toFive(from) : at;
    if (begins > at) restUntil(begins);
    // A short wait before serving stays in the last one.
    const ends = i === windows.length - 1 && ready - to < REST ? ready : toFive(to);
    at = Math.max(begins + FIVE, ends);
    found.push({ from: begins, to: at, ...of });
  }
  if (ready - at >= REST) restUntil(ready);
  return found;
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
export function dayName(at: number) {
  const date = new Date(at);
  return `${weekday(dayOf(date))}, ${date.getMonth() + 1}/${date.getDate()}`;
}
export const sameDay = (a: number, b: number) => dayOf(new Date(a)) === dayOf(new Date(b));
/** "7:00 PM" on the day it is `now`, else "Sat, 12/26, 7:00 PM". */
export const dayAndTime = (at: number, now: number) =>
  sameDay(at, now) ? clock(at) : `${dayName(at)}, ${clock(at)}`;

/** "5:40 to 7:00 PM", "11:30 AM to 12:10 PM"; on another day than `now`, "Sat, 12/26, 5:40 to 7:00 PM". */
export function fromTo(from: number, to: number, now: number) {
  const [a, b] = [from, to].map(clock);
  // AM and PM once, when both are in the same half of the day (a phone's space there can be a narrow one).
  const half = /\s?[AP]M$/;
  const short = a.match(half)?.[0] === b.match(half)?.[0] ? a.replace(half, '') : a;
  const until = sameDay(from, to) ? b : dayAndTime(to, from);
  return `${sameDay(from, now) ? '' : `${dayName(from)}, `}${sameDay(from, to) ? short : a} to ${until}`;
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
