import { addDays, dateOf, dayOf, weekday, type Chapter, type Recipe } from '@/data';

import type { Cooking, Reminder } from './cooks';
import {
  DAWN,
  QUIET,
  quietBetween,
  REST,
  readyTimes,
  schedule,
  type Begins,
  type Moment,
  type Part,
  type Progress,
  type Schedule,
} from './schedule';
import { clock } from './timers';
import { comesBack, cooks, doingOf, duration, guessed, onHeat, totalTime } from './timing';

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
 * the cook's own, else as if you start now. `begins`: starts you're choosing, before the cook has them. `exact`: only for that time, or null. Null for a short recipe, or one without timing.
 */
export function planFor(
  recipe: Pick<Recipe, 'intro' | 'chapters'>,
  cook: Cooking | undefined,
  now: number,
  {
    ready,
    exact = false,
    begins = cook?.begins,
  }: { ready?: number; exact?: boolean; begins?: Begins } = {},
): Schedule | null {
  const { chapters } = recipe;
  if (!isLong(chapters)) return null;
  const wanted = ready ?? cook?.readyAt ?? now + totalTime(chapters)! * 1000;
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

/** Whether to agree on a schedule before starting: from now, it runs into the night. */
export const needsSchedule = (cook: Cooking | undefined, plan: Schedule | null, now: number) =>
  Boolean(
    plan && !cook?.reminders && !underWay(cook) && quietBetween(now, plan.ready, QUIET).length,
  );

const QUARTER = 15 * 60_000;
/** Starts are said to the quarter hour, the earlier one. */
const toQuarter = (at: number) => Math.floor(at / QUARTER) * QUARTER;
/** When to start: a plan's first moment. */
export const startBy = ({ moments }: Schedule) => moments[0] && toQuarter(moments[0].at);

/** When a long rest that begins with a step is over (`isLoose`): at the next work in the plan, or else when it's ready. */
export function nightOver({ moments, ready }: Schedule, step: number) {
  const next = moments[moments.findLastIndex((m) => m.step === step) + 1];
  return toQuarter(next?.at ?? ready);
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
  /** "Mix and knead", "Roast for 1 h 15 min", "Rest about 19 h". */
  words: string;
  /** When to start it, or when the rest begins, on the quarter. */
  start: number;
  /** A rest that goes into another day: it stands between the two. */
  between?: boolean;
  /** It begins what's before a long rest, so its start can be changed. */
  part?: Part;
};

const HOURS = 3600;
/** A rest in words: "overnight", "3 h", "about 19 h", "3 days". */
function restWords(seconds: number, overnight: boolean) {
  if (overnight) return 'overnight';
  if (seconds < 6 * HOURS) return duration(Math.max(300, Math.round(seconds / 300) * 300));
  const unit = seconds < 48 * HOURS ? HOURS : 24 * HOURS;
  const n = Math.round(seconds / unit);
  return `${Math.abs(seconds - n * unit) < 60 ? '' : 'about '}${unit === HOURS ? `${n} h` : `${n} days`}`;
}

/** One step's work in a stretch. */
type Doing = {
  step: number;
  does?: string;
  /** How long it takes, our guesses too: only to tell what the stretch is mostly about. */
  seconds: number;
  /** The recipe's own time on the heat. */
  given: number;
  /** Done again and again: "Fold every 45 min, 4 times". */
  again?: string;
};
/**
 * What a stretch is called: the two things that take longest, in the video's order. Never with minutes we made
 * up (owner, 2026-12-24): only what's mostly on the heat for a time the recipe gives says it, alone, and what's
 * done again and again says how often. Without a verb it's its steps' numbers.
 */
function nameOf(doing: Doing[], steps: number[]) {
  const verbs = new Map<string, Doing>();
  for (const d of [...doing].sort((a, b) => a.step - b.step)) {
    if (!d.does) continue;
    const key = d.does.toLowerCase();
    const had = verbs.get(key);
    const [seconds, given] = [d.seconds + (had?.seconds ?? 0), d.given + (had?.given ?? 0)];
    verbs.set(key, { ...(had ?? d), seconds, given, again: had?.again ?? d.again });
  }
  const longest = [...verbs.values()].sort((a, b) => b.seconds - a.seconds);
  if (!longest.length) return stepNames(steps);
  const [{ does, given, again }] = longest;
  if (again) return again;
  if (given) return `${does} for ${duration(given)}`;
  // Covering a bowl isn't worth a word.
  return longest
    .filter((d, i) => !i || d.seconds >= 60)
    .slice(0, 2)
    .sort((a, b) => a.step - b.step)
    .map((d, i) => (i ? d.does!.toLowerCase() : d.does))
    .join(' and ');
}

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
  type Busy = Pick<Stretch, 'from' | 'to' | 'again' | 'about'> & {
    steps: number[];
    doing: Doing[];
  };
  const busy: Busy[] = [];
  for (const step of new Set(moments.map((m) => m.step))) {
    const chapter = chapters[step];
    const { timing } = chapter;
    const all = moments.filter((m) => m.step === step);
    const over = (m: Moment) => {
      const wait = roundOf(m)?.overnight || !cooks(chapter) ? 0 : (roundOf(m)?.wait ?? 0);
      return m.at + m.hands + (wait + guessed(timing)) * 1000;
    };
    const of = { steps: [step - first + 1], about: Boolean(timing?.about) };
    const doing = (seconds: number, more: Partial<Doing> = {}): Doing[] => [
      { step, does: doingOf(chapter), seconds, given: 0, ...more },
    ];
    if (timing && all.length > 1 && comesBack(timing)) {
      const [{ wait }] = timing.rounds;
      const every = wait ? ` every ${duration(wait)},` : '';
      const often = { again: `${timing.verb}${every} ${timing.rounds.length} times` };
      const [from, to] = [all[0].at, over(all[all.length - 1])];
      busy.push({ from, to, ...often, ...of, doing: doing((to - from) / 1000, often) });
      continue;
    }
    // Only a wait, with nothing to do for it: that's the rest itself.
    const waits = timing?.rounds.some((r) => r.wait) && !timing.handsOn && !cooks(chapter);
    if (!waits)
      busy.push(
        ...all.map((m) => ({
          ...{ from: m.at, to: over(m), ...of },
          doing: doing((over(m) - m.at) / 1000, {
            given: onHeat(chapter) ? (roundOf(m)?.wait ?? 0) : 0,
          }),
        })),
      );
  }

  const windows: typeof busy = [];
  for (const b of busy.sort((x, y) => x.from - y.from)) {
    const last = windows[windows.length - 1];
    if (!last || b.from - last.to >= REST) windows.push({ ...b });
    else {
      last.to = Math.max(last.to, b.to);
      last.steps = [...new Set([...last.steps, ...b.steps])].sort((x, y) => x - y);
      last.doing = [...last.doing, ...b.doing];
      last.again ??= b.again;
      last.about ||= b.about;
    }
  }
  const found: Stretch[] = [];
  /** Where the last stretch ended. */
  let at = startBy(plan)!;
  /** And where it really did. */
  let was = moments[0].at;
  const restUntil = (to: number, till: number) => {
    const night = (m: Moment) => roundOf(m)?.overnight && m.at < to && m.at + m.hands >= at - FIVE;
    const overnight = moments.some(night);
    found.push({
      ...{ from: at, to, overnight, start: toQuarter(was), between: !sameDay(was, till) },
      words: `Rest ${restWords((till - was) / 1000, overnight)}`,
    });
  };
  const parts = [...plan.parts];
  for (const [i, { from, to, doing, ...of }] of windows.entries()) {
    // Between two there's always a rest; before the first only when the recipe begins with one.
    const begins = i || from - at >= REST ? toFive(from) : at;
    if (begins > at) restUntil(begins, from);
    // A short wait before serving stays in the last one.
    const ends = i === windows.length - 1 && ready - to < REST ? ready : toFive(to);
    at = Math.max(begins + FIVE, ends);
    was = i === windows.length - 1 && ready - to < REST ? ready : to;
    // Its part begins here, or with a rest just before.
    const part = parts[0] && parts[0].at <= from ? parts.shift() : undefined;
    found.push({
      ...{ from: begins, to: at, ...of, start: toQuarter(from), ...(part && { part }) },
      words: nameOf(doing, of.steps),
    });
  }
  if (ready - at >= REST) restUntil(ready, ready);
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

/** "5:40 to 7:00 PM", "11:30 AM to 12:10 PM"; on another day than `now`, "Sat, 12/26, 5:40 to 7:00 PM". */
export function fromTo(from: number, to: number, now: number) {
  const [a, b] = [from, to].map(clock);
  // AM and PM once, when both are in the same half of the day (a phone's space there can be a narrow one).
  const half = /\s?[AP]M$/;
  const short = a.match(half)?.[0] === b.match(half)?.[0] ? a.replace(half, '') : a;
  const until = sameDay(from, to) ? b : `${dated(to)}, ${b}`;
  return `${sameDay(from, now) ? '' : `${dated(from)}, `}${sameDay(from, to) ? short : a} to ${until}`;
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
