import { dayOf, daysBetween, shortDate, weekday, type Chapter, type Recipe } from '@/data';

import type { Cooking, Reminder } from './cooks';
import { QUIET, quietBetween, schedule, type Progress, type Schedule } from './schedule';
import { clock } from './timers';
import { comesBack, duration, totalTime } from './timing';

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
/** Nothing to do and nothing on the heat for this long is a rest; shorter, you're still cooking. */
const REST = 30 * 60_000;

/** Part of a plan: a stretch of cooking (`steps`: numbers as you read them), or a rest between two. */
export type Stretch = { seconds: number; steps?: number[]; again?: string };

/**
 * A plan as you'd tell it: cook, rest, cook, until it's served, with how long each takes. Something done
 * again and again (folds) is one stretch from its first time to its last; `again` says how often.
 */
export function stretchesOf(
  recipe: Pick<Recipe, 'intro' | 'chapters'>,
  { moments, ready }: Schedule,
): Stretch[] {
  const { chapters } = recipe;
  const first = firstStep(recipe);
  if (!moments.length) return [];
  type Busy = { from: number; to: number; steps: number[]; again?: string };
  const busy: Busy[] = [];
  for (const step of new Set(moments.map((m) => m.step))) {
    const chapter = chapters[step];
    const { timing } = chapter;
    const all = moments.filter((m) => m.step === step).sort((a, b) => a.at - b.at);
    const over = (m: (typeof all)[number]) =>
      m.at + m.hands + (cooks(chapter) ? (timing?.rounds[m.round]?.wait ?? 0) * 1000 : 0);
    const steps = [step - first + 1];
    if (timing && all.length > 1 && comesBack(timing)) {
      const [{ wait }] = timing.rounds;
      const verb = timing.verb.toLowerCase();
      const again = wait
        ? `${/^[aeiou]/.test(verb) ? 'an' : 'a'} ${verb} every ${duration(wait)}`
        : undefined;
      busy.push({ from: all[0].at, to: over(all[all.length - 1]), steps, again });
      continue;
    }
    // Only a wait, with nothing to do for it: that's the rest itself.
    const waits = timing?.rounds.some((r) => r.wait) && !timing.handsOn && !cooks(chapter);
    if (!waits) busy.push(...all.map((m) => ({ from: m.at, to: over(m), steps })));
  }
  busy.sort((a, b) => a.from - b.from);

  const windows: Busy[] = [];
  for (const b of busy) {
    const last = windows[windows.length - 1];
    if (!last || b.from - last.to >= REST) windows.push({ ...b });
    else {
      last.to = Math.max(last.to, b.to);
      last.steps = [...new Set([...last.steps, ...b.steps])].sort((x, y) => x - y);
      last.again ??= b.again;
    }
  }
  const found: Stretch[] = [];
  let at = Math.min(...moments.map((m) => m.at));
  for (const { from, to, steps, again } of windows) {
    if (from - at >= REST) found.push({ seconds: about((from - at) / 1000) });
    found.push({ seconds: about(Math.max(1, to - from) / 1000), steps, again });
    at = to;
  }
  const left = ready - at;
  const last = windows[windows.length - 1];
  if (left >= REST || !last) found.push({ seconds: about(left / 1000) });
  // A short one before serving stays in its window too.
  else if (left > 0)
    found[found.length - 1].seconds = about((Math.max(last.to, ready) - last.from) / 1000);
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
