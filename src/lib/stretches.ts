import type { Chapter, Recipe } from '@/data';

import type { Cooking, CookTimer } from './cooks';
import { firstStep, sameDay, stepNames, toQuarter } from './cook-plan';
import { heldBy, nameOfUnit, nthOf, runsOf, timesWord, timeOf, upper, type Run } from './repeats';
import { REST, type Part, type Schedule } from './schedule';
import { nextWhen, untilWhen } from './timers';
import { cooks, doingOf, duration, guessed, isLoose, onHeat, rangeOf, rowOf } from './timing';

/**
 * A cook as you'd tell it: stretches of work and the rests between them, before and while you do it. The one
 * place for its words: the schedule, the overview, a step, its timer, the Continue bar and the notification.
 */

export type State = 'done' | 'now' | 'next';
type Shared = {
  state: State;
  /** Where you are: the step you're on, or the rest it waits for. Only ever one place. */
  here?: true;
};
export type StepIn = Shared & {
  /** Its place in `recipe.chapters`, and the number you read. */
  step: number;
  number: number;
  doneAt?: number;
};
export type Rest = Shared & {
  /** "Rest 45 min", "Rested 45 min", "Rest about 19h", "Rest overnight". */
  words: string;
  /** The timer that runs for it. */
  timer?: CookTimer;
};
/** One time of several: "Second fold". */
export type Time = Shared & {
  name: string;
  /** To five minutes, so that equal waits look equal; to the minute once a timer runs for it. */
  start?: number;
  /** Nothing to wait for after the one before: "Right after". */
  follows?: true;
  doneAt?: number;
  /** Its own step, when each time has one. */
  step?: StepIn;
  /** The rest after it. */
  rest?: Rest;
};
/** A stretch of work, with `steps`; or a rest between two, without. */
export type Stretch = Rest & {
  /** The words without a time: "Roast". For the top of a step. */
  name: string;
  /** When to start it, or when the rest begins, on the quarter; to the minute once a timer runs for it. None without a schedule. */
  start?: number;
  doneAt?: number;
  /** Its steps, but for those in `times`. */
  steps?: StepIn[];
  /** What's done several times, each on its own: they stand inside the stretch. */
  times?: Time[];
  /** A rest that goes into another day: it stands between the two. */
  between?: boolean;
  /** It begins what's before a long rest, so its start can be changed. */
  part?: Part;
};

type Timed = Pick<Recipe, 'intro' | 'chapters'>;
const FIVE = 5 * 60_000;
const HOUR = 3600;
/** A wait shorter than this between two times isn't worth a line each: "Flip 4 times". */
const APART = 10 * 60;

/** A rest in words: "overnight", "3h", "about 19h", "3 days". */
function restWords(seconds: number, overnight: boolean) {
  if (overnight) return 'overnight';
  if (seconds < 6 * HOUR) return duration(Math.max(300, Math.round(seconds / 300) * 300));
  const unit = seconds < 48 * HOUR ? HOUR : 24 * HOUR;
  const n = Math.round(seconds / unit);
  return `${Math.abs(seconds - n * unit) < 60 ? '' : 'about '}${unit === HOUR ? `${n}h` : `${n} days`}`;
}

/** One time a step is done, where it stands in the recipe by itself (seconds from its start) and in this cook. */
type Bit = {
  step: number;
  round: number;
  from: number;
  to: number;
  /** When it starts by the plan, and when it's over: that, or when it was. */
  at?: number;
  end?: number;
  done: boolean;
  doneAt?: number;
  /** The rest after it is over. */
  rested: boolean;
  timer?: CookTimer;
};

const keyOf = (step: number, round: number) => `${step}-${round}`;

function bitsOf(chapters: Chapter[], first: number, plan: Schedule | null, cook?: Cooking): Bit[] {
  let clock = 0;
  const moments = new Map(plan?.moments.map((m) => [keyOf(m.step, m.round), m]));
  return rowOf(chapters, first).flatMap(({ step, round, hands, wait }) => {
    const chapter = chapters[step];
    const said = chapter.timing?.rounds[round];
    const heat = said?.overnight || !cooks(chapter) ? 0 : (said?.wait ?? 0);
    const work = hands + heat + guessed(chapter.timing);
    const from = clock;
    clock += hands + wait;
    const moment = moments.get(keyOf(step, round));
    if (!moment && !cook) return [];
    const over = cook?.finished.includes(step) || round < (cook?.rounds[step] ?? 0);
    const timer = cook?.timers.find((t) => t.step === step && t.round === round);
    const times = cook?.times?.[keyOf(step, round)];
    // What bakes is done when it's out; what rests, when it's put away.
    const done = Boolean(over || (timer && !heat));
    const doneAt = done ? (heat ? times?.over : (times?.worked ?? times?.over)) : undefined;
    const at = done ? undefined : moment?.at;
    const ends = heat && timer?.paused === undefined ? timer?.endsAt : undefined;
    return {
      ...{ step, round, from, to: from + work, at, done, doneAt, timer, rested: Boolean(over) },
      end: doneAt ?? ends ?? (at === undefined ? undefined : at + work * 1000),
    };
  });
}

type Window = { bits: Bit[]; from: number; to: number };
/** Work with less than half an hour between it is one stretch; so is what's done again and again. */
function windowsOf(chapters: Chapter[], bits: Bit[], runs: Run[]): Window[] {
  const busy = runs.flatMap((run): Window[] => {
    const own = bits.filter((b) => run.units.some((u) => u.step === b.step && u.round === b.round));
    return own.length ? [{ bits: own, from: own[0].from, to: own[own.length - 1].to }] : [];
  });
  for (const b of bits)
    if (!isWait(chapters[b.step]) && !busy.some((w) => w.bits.includes(b)))
      busy.push({ bits: [b], from: b.from, to: b.to });
  const windows: Window[] = [];
  for (const b of busy.sort((x, y) => x.from - y.from)) {
    const last = windows[windows.length - 1];
    if (!last || (b.from - last.to) * 1000 >= REST) windows.push({ ...b, bits: [...b.bits] });
    else {
      last.to = Math.max(last.to, b.to);
      last.bits.push(...b.bits);
    }
  }
  // Only a wait, with nothing to do for it: it goes with what it's the rest of.
  for (const b of bits)
    if (isWait(chapters[b.step]))
      (windows.findLast((w) => w.from <= b.from) ?? windows[0])?.bits.push(b);
  for (const w of windows) w.bits.sort((x, y) => x.step - y.step || x.round - y.round);
  return windows;
}
/** Only a wait, with nothing to do for it. */
const isWait = (chapter: Chapter) =>
  Boolean(chapter.timing?.rounds.some((r) => r.wait)) &&
  !chapter.timing!.handsOn &&
  !cooks(chapter);

/**
 * What a stretch is called: the two things that take longest, in the video's order. Never with minutes we made
 * up (owner, 2026-12-24): only what's mostly on the heat for a time the recipe gives says it, alone. What's done
 * again is always said, before anything longer: "Mix and fold twice". Without a verb it's its steps' numbers.
 */
function nameOf(chapters: Chapter[], { bits }: Window, runs: Run[], first: number) {
  const verbs = new Map<string, { does: string; step: number; seconds: number; given: number }>();
  const again = runs.filter((r) => bits.some((b) => timeOf([r], b)));
  for (const b of bits) {
    const does = doingOf(chapters[b.step]);
    if (!does || timeOf(again, b)) continue;
    const had = verbs.get(does.toLowerCase()) ?? { does, step: b.step, seconds: 0, given: 0 };
    const given = onHeat(chapters[b.step]) ? chapters[b.step].timing?.rounds[b.round]?.wait : 0;
    had.seconds += b.to - b.from;
    had.given += given ?? 0;
    verbs.set(does.toLowerCase(), had);
  }
  const longest = [...verbs.values()].sort((a, b) => b.seconds - a.seconds);
  const often = again.map((r) => ({
    does: `${r.verb} ${timesWord(r.units.length)}`,
    step: r.units[0].step,
  }));
  if (!again.length && longest[0]?.given)
    return { name: longest[0].does, words: `${longest[0].does} for ${duration(longest[0].given)}` };
  // Covering a bowl isn't worth a word; and next to a pair of verbs there's no room for a third.
  const pair = again.some((r) => /\s/.test(r.verb));
  const others = longest.filter((d, i) => (!i && !again.length) || (!pair && d.seconds >= 60));
  const said = [...often, ...others].slice(0, Math.max(1, pair ? often.length : 2));
  const steps = [...new Set(bits.map((b) => b.step - first + 1))];
  const words = said.length
    ? said
        .sort((a, b) => a.step - b.step)
        .map((d, i) => (i ? d.does.toLowerCase() : d.does))
        .join(' and ')
    : stepNames(steps);
  return { name: words, words };
}

const stateOf = (bits: Bit[], here: boolean): State =>
  bits.every((b) => b.done) ? 'done' : here || bits.some((b) => b.done || b.timer) ? 'now' : 'next';
/** When all of it was done, if that's known. */
const lastOf = (bits: Bit[]) =>
  bits.every((b) => b.doneAt !== undefined) ? Math.max(...bits.map((b) => b.doneAt!)) : undefined;

/**
 * A recipe's stretches and rests. With a `cook` all of it is there, done or not; without, what the plan still
 * has to do. No `plan`: the same without times.
 */
export function timelineOf(recipe: Timed, plan: Schedule | null, cook?: Cooking): Stretch[] {
  const { chapters } = recipe;
  const first = firstStep(recipe);
  const runs = runsOf(chapters, first);
  const bits = bitsOf(chapters, first, plan, cook);
  const windows = windowsOf(chapters, bits, runs);
  if (!windows.length) return [];

  /** What a running timer is for starts when that ends, to the minute, as the timer itself says. */
  const rings = new Map(
    cook?.timers.flatMap((t) => {
      const held = t.paused === undefined && heldBy(chapters, first, t);
      return held ? [[keyOf(held.step, held.round), t.endsAt] as const] : [];
    }),
  );
  const ringsAt = ({ step, round, at }: Bit) => {
    const end = rings.get(keyOf(step, round));
    return at !== undefined && end !== undefined && Math.abs(at - end) < 60_000 ? end : undefined;
  };

  const on = cook?.step ?? null;
  const waits = (b: Bit) => Boolean(b.timer) && b.done;
  /** You're on a step whose wait runs: then you're at that rest, not at the step. */
  const atRest = bits.find((b) => b.step === on && waits(b));
  const isHere = (b: Bit) => !atRest && b.step === on;
  const here = (is: boolean) => (is ? { here: true as const } : {});

  const stepIn = (step: number): StepIn => {
    const own = bits.filter((b) => b.step === step);
    const is = own.some(isHere);
    // A step that's only a rest is done once that's over.
    const state = isWait(chapters[step])
      ? own.every((b) => b.rested)
        ? 'done'
        : is || own.some((b) => b.timer)
          ? 'now'
          : 'next'
      : stateOf(own, is);
    return {
      ...{ step, number: step - first + 1, state, ...here(is) },
      ...(state === 'done' && { doneAt: lastOf(own) }),
    };
  };
  /** The rest after some work, until what's next. `ideal`: how long the recipe has it. */
  const restAfter = (bits_: Bit[], ideal: number, next: Bit | undefined, till?: number): Rest => {
    const running = bits_.filter(waits);
    const timer = (running.find((b) => b.step === on) ?? running.at(-1))?.timer;
    const end = lastOf(bits_) ?? Math.max(...bits_.map((b) => b.end ?? NaN));
    const until = next ? next.at : till;
    const over = !timer && (next ? next.done || next.rested : false);
    const long = !over && until !== undefined && end ? (until - end) / 1000 : ideal;
    const overnight = bits_.some((b) => chapters[b.step].timing?.rounds[b.round]?.overnight);
    return {
      words: `${over ? 'Rested' : 'Rest'} ${restWords(Math.max(long, 0), overnight)}`,
      state: over ? 'done' : timer ? 'now' : 'next',
      ...(timer && { timer }),
      ...here(Boolean(atRest && bits_.includes(atRest))),
    };
  };

  const timesOf = (w: Window): Pick<Stretch, 'steps' | 'times'> => {
    const steps = [...new Set(w.bits.map((b) => b.step))];
    const run = runs.find((r) => w.bits.some((b) => timeOf([r], b)));
    const units = run ? w.bits.filter((b) => timeOf([run], b)) : [];
    const own = new Set(run?.units.map((u) => u.step)).size > 1;
    const gap = (n: number) => (units[n + 1] ? units[n + 1].from - units[n].to : 0);
    if (!run || !(own || units.some((_, n) => gap(n) >= APART)))
      return { steps: steps.map(stepIn) };
    // They're said from where the stretch is said to start.
    const [begin] = units;
    const shift = !begin.at || cook?.rounds[begin.step] ? 0 : begin.at - toQuarter(begin.at);
    const times = units.map((b, n): Time => {
      const next = units[n + 1];
      const within = w.bits.filter((o) => o.from >= b.from && next && o.from < next.from);
      const is = isHere(b) && round(b.step) === b.round;
      return {
        name: upper(nthOf(run, timeOf([run], b)!.n)),
        ...{ state: stateOf([b], is), ...here(is) },
        ...(b.at !== undefined && {
          start: ringsAt(b) ?? Math.round((b.at - shift) / FIVE) * FIVE,
        }),
        ...(n && gap(n - 1) < 60 && { follows: true as const }),
        ...(b.done && { doneAt: b.doneAt }),
        ...(own && { step: stepIn(b.step) }),
        ...(gap(n) >= 60 && { rest: restAfter(within, gap(n), next) }),
      };
    });
    return {
      steps: steps.filter((s) => !own || !units.some((u) => u.step === s)).map(stepIn),
      times,
    };
  };
  /** Which time of a step you're at. */
  const round = (step: number) =>
    Math.min(cook?.rounds[step] ?? 0, Math.max(0, (chapters[step].timing?.rounds.length ?? 1) - 1));

  const found: Stretch[] = [];
  const parts = [...(plan?.parts ?? [])];
  /** A rest between two stretches, or before the first or after the last. */
  const rest = (is: Rest, from: number | undefined, to: number | undefined) =>
    found.push({
      ...{ ...is, name: is.words },
      ...(from !== undefined && { start: toQuarter(from) }),
      ...(from !== undefined && to !== undefined && { between: !sameDay(from, to) }),
    });
  windows.forEach((w, i) => {
    const work = w.bits.filter((b) => !isWait(chapters[b.step]));
    const next = windows[i + 1];
    const begins = work.find((b) => !b.done);
    const starts = begins?.at;
    const before = !i && w.bits[0].from < w.from ? w.bits[0] : undefined;
    if (before && (w.from - before.from) * 1000 >= REST)
      rest(restAfter([before], w.from - before.from, work[0]), before.at ?? before.doneAt, starts);
    const part =
      parts[0] && starts !== undefined && parts[0].at <= starts ? parts.shift() : undefined;
    const is = work.some(isHere) || w.bits.some(isHere);
    const state = stateOf(work, is);
    found.push({
      ...{ ...nameOf(chapters, w, runs, first), state, ...here(is), ...timesOf(w) },
      ...(starts !== undefined && { start: ringsAt(begins!) ?? toQuarter(starts) }),
      ...(state === 'done' && { doneAt: lastOf(work) }),
      ...(part && { part }),
      ...(() => {
        const timer = work.find((b) => b.timer && !b.done)?.timer;
        return timer ? { timer } : {};
      })(),
    });
    const after = w.bits.filter((b) => b !== before);
    // What only waits for another time of the same is that one's rest.
    const again = runs.flatMap((r) => r.units.slice(0, -1));
    const last = after.filter((b) => !again.some((u) => u.step === b.step && u.round === b.round));
    const from = lastOf(work) ?? Math.max(...work.map((b) => b.end ?? NaN));
    const known = Number.isNaN(from) ? undefined : from;
    if (next) {
      const [begin] = next.bits.filter((b) => !isWait(chapters[b.step]));
      rest(restAfter(last, next.from - w.to, begin), known, begin.at);
      return;
    }
    const total = rowOf(chapters, first).reduce((sum, b) => sum + b.hands + b.wait, 0);
    const left = plan && known ? (plan.ready - known) / 1000 : total - w.to;
    if (left * 1000 >= REST)
      rest(restAfter(last, left, undefined, plan?.ready), known, plan?.ready);
  });
  return found;
}

/** What a plan still has to do, each with its start. */
export const stretchesOf = (recipe: Timed, plan: Schedule) =>
  timelineOf(recipe, plan).map((s) => ({ ...s, start: s.start ?? toQuarter(plan.ready) }));

/** What the stretch a step is in is called, for the top of that step. Null when there's only one. */
export function stretchName(timeline: Stretch[], step: number): string | null {
  const work = timeline.filter((s) => s.steps);
  if (work.length < 2) return null;
  const is = (s?: StepIn) => s?.step === step;
  return work.find((s) => s.steps!.some(is) || s.times?.some((t) => is(t.step)))?.name ?? null;
}

const KNEADED = /\b(knead|whip|whisk|beat|stir|churn)/i;
/** What a step's wait is for, said the same everywhere. */
export type WaitFor = {
  /** How long its timer should run from now (ms); what's left of it once it does. */
  ms: number;
  /** On the clock, with a schedule. */
  until?: number;
  /** For the button: "Rest until 8:15 PM", "Bake until 6:40 PM", "Start 30 min". */
  start: string;
  /** Under the time that's left: "Stretch and fold at 8:15 PM", "Ready at 7:00 PM", "Then shape". */
  then?: string;
  /** What comes after it, to show: a place in `recipe.chapters`. */
  next?: number;
  /** Why not to finish a long rest early: "It needs until tomorrow". */
  needs?: string;
};
/** For a step with a wait still to come or running, else null. */
export function waitOf(
  recipe: Timed,
  plan: Schedule | null,
  cook: Cooking | undefined,
  now: number,
  step: number,
): WaitFor | null {
  const { chapters } = recipe;
  const first = firstStep(recipe);
  const chapter = chapters[step];
  const { timing } = chapter;
  const timer = cook?.timers.find((t) => t.step === step);
  const round = timer?.round ?? cook?.rounds[step] ?? 0;
  const said = timing?.rounds[round];
  if (!timing || !said?.wait) return null;
  const held = heldBy(chapters, first, { step, round });
  const at = held
    ? plan?.moments.find((m) => m.step === held.step && m.round === held.round)?.at
    : plan?.ready;
  const loose = isLoose(chapter, said);
  /** How long the plan lets it: a long rest to the quarter, one with a range as far as that goes. */
  const long = () => {
    const wait = said.wait * 1000;
    const mine = plan?.moments.find((m) => m.step === step && m.round === round);
    if (at === undefined || cooks(chapter)) return wait;
    if (loose) return toQuarter(at) > now ? toQuarter(at) - now : wait;
    const { min, max } = rangeOf(chapter, said);
    const planned = mine ? at - mine.at - mine.hands : wait;
    return Math.min(max * 1000, Math.max(min * 1000, planned));
  };
  const ms = timer ? (timer.paused ?? Math.max(0, timer.endsAt - now)) : long();
  const until = plan && timer?.paused === undefined ? now + ms : undefined;
  const verb = cooks(chapter) ? timing.verb : 'Rest';
  const clocked = until !== undefined && ms >= APART * 1000 && !KNEADED.test(verb);
  const next = held && nameOfUnit(chapters, first, held);
  return {
    ...{ ms, ...(until !== undefined && { until }) },
    start: clocked
      ? `${verb} until ${untilWhen(until, now)}`
      : said.overnight
        ? 'Start overnight rest'
        : `Start ${duration(ms / 1000)}`,
    ...(until !== undefined
      ? {
          then: `${next ?? 'Ready'} ${nextWhen(until, now)}`,
        }
      : next && { then: `Then ${next.toLowerCase()}` }),
    ...(held && { next: held.step }),
    ...(loose && until !== undefined && { needs: `It needs until ${untilWhen(until, now)}` }),
  };
}
