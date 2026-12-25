import type { Chapter } from '@/data';

import { isLoose, needsOf, rangeOf, rowOf } from './timing';

/**
 * When to do what, so a recipe is ready on time. One pure function, `schedule`, over the recipe as a row
 * of work and waits in its video's order (`rowOf`). It works on sets of possible start times: the waits'
 * ranges, the nights and the quiet hours decide which starts can work at all, then each start is picked as
 * close to the ideal wait as those allow.
 */

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Hours without hands-on work, in minutes after midnight on the phone's clock. */
export type Quiet = { from: number; to: number };
export const QUIET: Quiet = { from: 22 * 60 + 30, to: 7 * 60 };

/** One bit of hands-on work: which repeat of which step, and when. */
export type Moment = { step: number; round: number; at: number; hands: number };
/**
 * What's before a rest that can stretch: it moves as one, its short rests and all. `step` is the one it
 * begins with, `at` its start, and `choices` every start it could have that day, on the half hour.
 */
export type Part = { step: number; at: number; choices: number[] };
export type Schedule = { ready: number; moments: Moment[]; parts: Part[] };
/** Starts someone chose, in minutes after midnight, by the step a part begins with. */
export type Begins = Record<number, number>;

/** How far along a cook is. */
export type Progress = {
  finished: number[];
  /** Repeats done, waits included, by step. */
  rounds: Record<number, number>;
  /** Steps waiting now: when their hands-on work ended. */
  waiting: Record<number, number>;
};

type Steps = (Pick<Chapter, 'timing'> & { text?: string })[];
/** A bit of work and the wait after it, in milliseconds. */
type Block = {
  step: number;
  round: number;
  hands: number;
  wait: number;
  min: number;
  max: number;
  overnight?: true;
  loose: boolean;
  /** Can't start before this. */
  from: number;
  /** It follows a night: as late as it can be, not as soon. */
  late?: true;
};
/** Possible times, first to last, both included. */
export type Span = [number, number];

/** How early the last thing may be done, when nothing hits the ready time exactly. */
const EARLY = HOUR;
/** How far ahead to look for a ready time that works. */
const HORIZON = 14 * DAY;
/** A wait this long is a rest: shorter, you're still at it. */
export const REST = 30 * MIN;
/** A night's rest: work is done by this hour the evening before, and it goes on from this one. */
const [EVENING, MORNING] = [22, 7];
/** When a part that can move starts, unless you choose: after work and a quick dinner (owner, 2026-12-24). */
const DINNER_DONE = 19 * 60 + 30;
const HALF = 30 * MIN;
/** The least a night's rest is. */
const NIGHT = 8 * HOUR;
/** Up to this hour it's still the evening before. */
export const DAWN = 5;

/**
 * A start time for every repeat still to do, for `ready`. If that can't be made, the plan for the
 * earliest ready time after it that can (`ready` in the answer says which).
 *
 * On time, it works backwards from `ready` with ideal waits. Late, it works forwards from `now`,
 * so the waits still far off shrink first. What's before a long rest starts at 7:30 PM, or as near to it
 * as the rest lets it, or when `begins` says. Null: nothing works, even without quiet hours.
 */
export function schedule(
  steps: Steps,
  {
    ready,
    now,
    quiet = QUIET,
    first = 0,
    done,
    begins = {},
    exact = false,
  }: {
    ready: number;
    now: number;
    quiet?: Quiet | null;
    /** The first real step (1 after an intro). */
    first?: number;
    done?: Progress;
    begins?: Begins;
    /** Only this ready time: null if it can't be made. */
    exact?: boolean;
  },
): Schedule | null {
  const row = blocksOf(steps, first, done);
  if (!row.length) return { ready, moments: [], parts: [] };
  const last = row.length - 1;
  const lowest = now - HORIZON;
  const highest = Math.max(now, ready) + HORIZON;
  const going = done ? goingOn(row, now) : -1;
  const reachable = (from: number) =>
    startsIn(row, [from, justBegun(done) ? from : highest], quiet, going);
  /** The starts of block `i` from which what follows can start in `next`. */
  const before = (i: number, next: Span) =>
    startsBefore(i === last ? served(row[i]) : row[i], next);

  /** Backwards from the ready time, each wait as near its ideal as `can` allows. */
  const backwards = (to: number, can: Span[][]) => {
    const starts: number[] = [];
    const parts: Part[] = [];
    let next = to;
    for (let i = last; i >= 0; i -= 1) {
      const b = row[i];
      const part = b.loose && !done ? partBefore(i, next, can) : null;
      if (part) {
        starts.unshift(...part.starts);
        parts.unshift(part.is);
        next = part.is.at;
        i -= part.starts.length - 1;
        continue;
      }
      const ends = b.overnight ? hour(eveningOf(next), -1, EVENING) : next - b.wait;
      const start = nearest(overlap(can[i], before(i, [next, next])), ends - b.hands);
      if (start === null) return null;
      starts.unshift(start);
      next = start;
    }
    return { starts, parts };
  };
  /** The part that ends with block `i`, moved as one to where it starts best. */
  const partBefore = (i: number, next: number, can: Span[][]) => {
    const from = row.findLastIndex((b, n) => n < i && b.loose) + 1;
    let long = 0;
    const offsets = row.slice(from, i + 1).map((b) => {
      const at = long;
      long += b.hands + b.wait;
      return at;
    });
    const back = (spans: Span[], by: number) => spans.map(([a, z]): Span => [a - by, z - by]);
    const spans = offsets.reduce(
      (all, by, n) => overlap(all, back(can[from + n], by)),
      back(before(i, [next, next]), offsets[i - from]),
    );
    const at = startOf(spans, {
      ...{ ideal: row[i].overnight ? null : next - long, next, now },
      chosen: begins[row[from].step],
    });
    if (at === null) return null;
    const choices = halves(spans).filter((t) => t >= now && midnight(t) === midnight(at));
    if (!choices.includes(at)) choices.push(at);
    return {
      starts: offsets.map((by) => at + by),
      is: { step: row[from].step, at, choices: choices.sort((a, b) => a - b) },
    };
  };
  /** Forwards from the earliest start, so it's the later waits that give. */
  const forwards = (to: number, can: Span[][]) => {
    // Which starts still make it to `to`, from the last block back.
    const makes: Span[][] = [];
    for (let i = last; i >= 0; i -= 1) {
      const next: Span[] = i === last ? [[to, to]] : makes[0];
      makes.unshift(
        merge(
          overlap(
            can[i],
            next.flatMap((s) => before(i, s)),
          ),
        ),
      );
    }
    if (!makes[0].length) return null;
    // What's after a long rest is tied to the ready time, not to when that rest could be over.
    const tied = backwards(to, can)?.starts;
    const starts = [row[0].late ? (tied?.[0] ?? makes[0][makes[0].length - 1][1]) : makes[0][0][0]];
    for (let i = 1; i <= last; i += 1) {
      const b = row[i - 1];
      const end = starts[i - 1] + b.hands;
      const start = nearest(
        overlap(makes[i], after(b, [starts[i - 1], starts[i - 1]])),
        b.loose && tied ? tied[i] : end + (b.overnight ? 2 * DAY : b.wait),
      );
      if (start === null) return null;
      starts.push(start);
    }
    return { starts, parts: [] };
  };

  const can = reachable(now);
  const moves = !done && row.some((b) => b.loose);
  const plan = (to: number): Schedule | null => {
    // In a cook under way, what's next follows from what's done, not from the ready time.
    const ideal = done ? null : backwards(to, reachable(lowest));
    const found =
      ideal && ideal.starts[0] >= now
        ? ideal
        : ((moves ? backwards(to, can) : null) ?? forwards(to, can) ?? backwards(to, can));
    if (!found) return null;
    const { starts, parts } = found;
    return (
      starts && {
        ...{ ready: to, parts },
        moments: row.map(({ step, round, hands }, i) => ({ step, round, at: starts[i], hands })),
      }
    );
  };

  const planned = plan(ready);
  if (planned) return planned;
  if (exact) return null;
  const soonest = can[last][0] ? after(row[last], can[last][0])[0][0] : Infinity;
  const step = 5 * MIN;
  for (let to = Math.max(ready, soonest); to < highest; to = (Math.floor(to / step) + 1) * step) {
    const later = plan(to);
    if (later) return later;
  }
  return quiet ? schedule(steps, { ready, now, quiet: null, first, done, begins }) : null;
}

/** Someone said Start now: the first work is now, not when it would suit better. */
const justBegun = (done?: Progress) =>
  done &&
  !done.finished.length &&
  !Object.keys(done.waiting).length &&
  !Object.values(done.rounds).some(Boolean);
/** What you're in the middle of goes on however late it is: up to here, the quiet hours don't count. */
const goingOn = (row: Block[], now: number) =>
  row[0].from < now + REST ? row.findIndex((b) => b.wait >= REST) : -1;
/** The last bit of work, which may be done a little before it's served. */
const served = (b: Block): Block => ({ ...b, max: Math.max(b.max, b.wait + EARLY) });

/** Every start each block can have, if the first starts within `begin`. */
function startsIn(row: Block[], begin: Span, quiet: Quiet | null, going: number) {
  const all: Span[][] = [];
  row.forEach((b, i) => {
    const spans = i ? all[i - 1].flatMap((s) => after(row[i - 1], s)) : [begin];
    all.push(
      merge(
        spans.flatMap(([a, z]) => free(b.hands, Math.max(a, b.from), z, i <= going ? null : quiet)),
      ),
    );
  });
  return all;
}

/** Every time it can be ready at, from `now` to `until`: exactly those `schedule` keeps to. */
export function readyTimes(
  steps: Steps,
  { now, until, first = 0, done }: { now: number; until: number; first?: number; done?: Progress },
): Span[] {
  const row = blocksOf(steps, first, done);
  const last = row.at(-1);
  if (!last) return [];
  const starts = startsIn(
    row,
    [now, justBegun(done) ? now : until],
    QUIET,
    done ? goingOn(row, now) : -1,
  ).at(-1)!;
  return merge(starts.flatMap((s) => after(served(last), s)));
}

/** What's still to do, each with when it can start at the soonest. */
function blocksOf(steps: Steps, first: number, done?: Progress): Block[] {
  const waits = (i: number) => done?.waiting[i];
  const left = (i: number, round: number) =>
    // The repeat being waited on has its work behind it.
    round >= (done?.rounds[i] ?? 0) + (waits(i) === undefined ? 0 : 1);
  const row = rowOf(steps, first, (i, round) => !done?.finished.includes(i) && left(i, round)).map(
    (b): Block => ({
      ...b,
      ...{ hands: b.hands * 1000, wait: b.wait * 1000, min: b.min * 1000, max: b.max * 1000 },
      from: -Infinity,
    }),
  );
  const needs = needsOf(steps, first);
  for (const [step, ended] of Object.entries(done?.waiting ?? {})) {
    const i = Number(step);
    const rest = steps[i]?.timing?.rounds[done?.rounds[i] ?? 0];
    if (!rest || done?.finished.includes(i)) continue;
    // What it's holding up: its own next repeat, or the first step that needs it.
    const held = row.find((b) => b.step === i || needs[b.step].includes(i));
    if (!held) continue;
    const free = rest.overnight
      ? after({ hands: 0, min: 0, max: 0, overnight: true }, [ended, ended])[0][0]
      : ended + rangeOf(steps[i], rest).min * 1000;
    held.from = Math.max(held.from, free);
    if (isLoose(steps[i], rest)) held.late = true;
  }
  return row;
}

const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);
/** A time of day, in minutes after midnight, so many days from another moment. */
const onDay = (at: number, days: number, minutes: number) => {
  const day = new Date(at);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() + days);
  return day.setMinutes(minutes);
};
/** The half hours in some spans. */
const halves = (spans: Span[]) =>
  spans.flatMap(([a, z]) => {
    const all: number[] = [];
    for (let t = Math.ceil(a / HALF) * HALF; t <= z; t += HALF) all.push(t);
    return all;
  });

/**
 * When a part starts, of the times it can: the one you chose while it still fits, else 7:30 PM or as near
 * to it as can be. `ideal`: where the recipe's own rest puts it; null for a night, which is the evening
 * before `next`.
 */
function startOf(
  spans: Span[],
  {
    ideal,
    next,
    now,
    chosen,
  }: { ideal: number | null; next: number; now: number; chosen?: number },
) {
  const near = ideal ?? onDay(eveningOf(next).getTime(), -1, DINNER_DONE);
  const closest = (times: number[]) =>
    times.reduce((a, b) => (Math.abs(b - near) < Math.abs(a - near) ? b : a));
  const dayBy = (minutes: number) => [-1, 0, 1].map((d) => onDay(near, d, minutes));
  if (chosen !== undefined) {
    const fits = dayBy(chosen).filter((t) => spans.some(([a, z]) => t >= a && t <= z));
    if (fits.length) return closest(fits);
  }
  const evening = closest(dayBy(DINNER_DONE));
  const at = nearest(spans, evening);
  if (at === null || at === evening) return at;
  // A rest within the day has no evening before it: as the recipe has it.
  const within = ideal !== null && midnight(ideal) === midnight(next);
  const best = within ? nearest(spans, ideal)! : at;
  // The evening has begun already: now. Otherwise on a half hour, if one fits.
  const round = best === now ? [] : halves(spans).filter((t) => Math.abs(t - best) < HALF);
  return round.length
    ? nearest(
        round.map((t): Span => [t, t]),
        best,
      )
    : best;
}

type Waits = Pick<Block, 'hands' | 'min' | 'max' | 'overnight'>;

/** The day (its midnight) whose evening a time belongs to: past midnight it's still the one before. */
function eveningOf(at: number): Date {
  const day = new Date(at - DAWN * HOUR);
  day.setHours(0, 0, 0, 0);
  return day;
}
/** An hour on a day so many days from another, on the phone's clock. */
const hour = (day: Date, days: number, hours: number) =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate() + days, hours).getTime();

/** When what follows a block can start, if the block itself starts within a span. */
function after({ hands, min, max, overnight }: Waits, [a, z]: Span): Span[] {
  if (!overnight) return [[a + hands + min, z + hands + max]];
  const spans: Span[] = [];
  for (let day = eveningOf(a + hands); ; day = new Date(hour(day, 1, 0))) {
    const ends = Math.max(a + hands, hour(day, 0, DAWN));
    if (ends > z + hands) return spans;
    // The next day, from the morning on.
    spans.push([Math.max(ends + NIGHT, hour(day, 1, MORNING)), hour(day, 2, DAWN) - 1]);
  }
}

/** The starts of a block from which what follows can start within a span. */
function startsBefore({ hands, min, max, overnight }: Waits, [a, z]: Span): Span[] {
  if (!overnight) return [[a - hands - max, z - hands - min]];
  const spans: Span[] = [];
  for (let day = eveningOf(a); hour(day, 0, DAWN) <= z; day = new Date(hour(day, 1, 0))) {
    const next = Math.min(z, hour(day, 1, DAWN) - 1);
    if (next < Math.max(a, hour(day, 0, MORNING))) continue;
    // Some time the day before.
    const ends: Span = [hour(day, -1, DAWN), Math.min(next - NIGHT, hour(day, 0, DAWN) - 1)];
    if (ends[1] >= ends[0]) spans.push([ends[0] - hands, ends[1] - hands]);
  }
  return spans;
}

/** The quiet stretches touching a range, on the phone's clock (so a clock change is right). */
export function quietBetween(from: number, to: number, quiet: Quiet | null): Span[] {
  if (!quiet) return [];
  const nights: Span[] = [];
  const day = new Date(from);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() - 1);
  for (; day.getTime() < to; day.setDate(day.getDate() + 1)) {
    const at = (minutes: number, later: number) =>
      new Date(day.getFullYear(), day.getMonth(), day.getDate() + later, 0, minutes).getTime();
    const night: Span = [at(quiet.from, 0), at(quiet.to, quiet.to <= quiet.from ? 1 : 0)];
    if (night[1] > from && night[0] < to) nights.push(night);
  }
  return nights;
}

/** Starts from `from` to `to` whose work stays clear of the quiet hours. */
function free(hands: number, from: number, to: number, quiet: Quiet | null): Span[] {
  const open: Span[] = [];
  let start = from;
  for (const [a, z] of quietBetween(from, to + hands, quiet)) {
    if (a - hands >= start) open.push([start, Math.min(to, a - hands)]);
    start = Math.max(start, z);
  }
  if (start <= to) open.push([start, to]);
  return open;
}

const overlap = (a: Span[], b: Span[]): Span[] =>
  a
    .flatMap(([a1, z1]) => b.map(([a2, z2]): Span => [Math.max(a1, a2), Math.min(z1, z2)]))
    .filter(([from, to]) => from <= to);

function merge(spans: Span[]): Span[] {
  const out: Span[] = [];
  for (const [a, z] of [...spans].sort((x, y) => x[0] - y[0])) {
    const end = out[out.length - 1];
    if (end && a <= end[1]) end[1] = Math.max(end[1], z);
    else out.push([a, z]);
  }
  return out;
}

/** The time in `spans` nearest to `to`. */
function nearest(spans: Span[], to: number): number | null {
  let best: number | null = null;
  for (const [a, z] of spans) {
    const t = Math.min(z, Math.max(a, to));
    if (best === null || Math.abs(t - to) < Math.abs(best - to)) best = t;
  }
  return best;
}
