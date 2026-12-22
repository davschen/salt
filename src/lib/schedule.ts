import type { Chapter } from '@/data';

/**
 * When to do what, so a recipe is ready on time. One pure function, `schedule`, working on sets of
 * possible start times: the waits' ranges and the quiet hours decide which starts can work at all,
 * then each start is picked as close to the ideal wait as those allow.
 */

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Hours without hands-on work, in minutes after midnight on the phone's clock. */
export type Quiet = { from: number; to: number };
export const QUIET: Quiet = { from: 22 * 60 + 30, to: 7 * 60 };

/** One bit of hands-on work: which repeat of which step, and when. */
export type Moment = { step: number; round: number; at: number; hands: number };
export type Schedule = { ready: number; moments: Moment[] };

/** How far along a cook is. */
export type Progress = {
  finished: number[];
  /** Repeats done, waits included, by step. */
  rounds: Record<number, number>;
  /** Steps waiting now: when their hands-on work ended. */
  waiting: Record<number, number>;
};

type Steps = Pick<Chapter, 'timing'>[];
type Block = {
  step: number;
  round: number;
  hands: number;
  /** The wait after it. */
  wait: number;
  min: number;
  max: number;
  /** Can't start before this. */
  from: number;
};
/** Possible start times, first to last, both included. */
type Span = [number, number];

/** How early the last thing may be done, when nothing hits the ready time exactly. */
const EARLY = HOUR;
/** How far ahead to look for a ready time that works. */
const HORIZON = 14 * DAY;

/**
 * A start time for every repeat still to do, for `ready`. If that can't be made, the plan for the
 * earliest ready time after it that can (`ready` in the answer says which).
 *
 * On time, it works backwards from `ready` with ideal waits. Late, it works forwards from `now`,
 * so the waits still far off shrink first. Steps off the longest path fit into its waits. Null:
 * nothing works, even without quiet hours.
 */
export function schedule(
  steps: Steps,
  {
    ready,
    now,
    quiet = QUIET,
    first = 0,
    done,
    pins = {},
    exact = false,
  }: {
    ready: number;
    now: number;
    quiet?: Quiet | null;
    /** The first real step (1 after an intro). */
    first?: number;
    done?: Progress;
    /** Starts chosen by hand, by `momentId`. */
    pins?: Record<string, number>;
    /** Only this ready time: null if it can't be made. */
    exact?: boolean;
  },
): Schedule | null {
  const todo = steps.map((_, i) => i).filter((i) => i >= first && !done?.finished.includes(i));
  if (!todo.length) return { ready, moments: [] };
  const needs = (i: number) =>
    (steps[i].timing?.needs ?? todo.filter((n) => n < i)).filter((n) => todo.includes(n) && n < i);
  const blocks = new Map(todo.map((i) => [i, blocksOf(steps[i], i, done)]));
  /** When a step already waiting, with nothing left to do itself, lets the next one start. */
  const freeAt = (i: number) => {
    const ended = done?.waiting[i];
    if (ended === undefined) return -Infinity;
    const last = steps[i].timing?.rounds[done?.rounds[i] ?? 0];
    return ended + (last?.min ?? last?.wait ?? 0) * 1000;
  };
  for (const i of todo) {
    const [head] = blocks.get(i)!;
    if (!head) continue;
    head.from = Math.max(
      freeAt(i),
      ...needs(i)
        .filter((n) => !blocks.get(n)!.length)
        .map(freeAt),
    );
  }

  // The longest path through the steps sets the pace; the rest fits around it.
  const length = new Map<number, number>();
  const before = new Map<number, number | undefined>();
  for (const i of todo) {
    const [prev] = needs(i).sort((a, b) => length.get(b)! - length.get(a)!);
    before.set(i, prev);
    const own = blocks.get(i)!.reduce((sum, b) => sum + b.hands + b.wait, 0);
    length.set(i, own + (prev === undefined ? 0 : length.get(prev)!));
  }
  const path: number[] = [];
  let at: number | undefined = [...todo].sort((a, b) => length.get(b)! - length.get(a)!)[0];
  for (; at !== undefined; at = before.get(at)) path.unshift(at);
  const chain = path.flatMap((i) => blocks.get(i)!);
  const sides = todo.filter((i) => !path.includes(i)).reverse();

  const lowest = now - HORIZON;
  const spans = (b: Block, from: number, to: number) => {
    const pin = pins[momentId(b)];
    const open = free(b.hands, Math.max(from, b.from), to, quiet);
    return pin === undefined ? open : overlap(open, [[pin, pin]]);
  };
  const highest = Math.max(now, ready) + HORIZON;
  /** Every start each block can have, if nothing starts before `from`. */
  const reachable = (from: number) => {
    const all: Span[][] = [];
    chain.forEach((b, i) => {
      const prev = chain[i - 1];
      all.push(
        prev
          ? all[i - 1].flatMap(([a, z]) =>
              spans(b, a + prev.hands + prev.min, z + prev.hands + prev.max),
            )
          : spans(b, from, highest),
      );
    });
    return all.map(merge);
  };
  const last = chain[chain.length - 1];

  /** Backwards from the ready time, each wait as near its ideal as `can` allows. */
  const backwards = (to: number, can: Span[][]) => {
    const starts: number[] = [];
    for (let i = chain.length - 1; i >= 0; i -= 1) {
      const b = chain[i];
      const end = i === chain.length - 1 ? to : starts[0];
      const max = b === last ? Math.max(b.max, b.wait + EARLY) : b.max;
      const within = overlap(can[i], [[end - b.hands - max, end - b.hands - b.min]]);
      const start = nearest(within, end - b.hands - b.wait);
      if (start === null) return null;
      starts.unshift(start);
    }
    return starts;
  };
  /** Forwards from the earliest start, so it's the later waits that give. */
  const forwards = (to: number, can: Span[][]) => {
    // Which starts still make it to `to`, from the last block back.
    const makes: Span[][] = [];
    for (let i = chain.length - 1; i >= 0; i -= 1) {
      const b = chain[i];
      const max = b === last ? Math.max(b.max, b.wait + EARLY) : b.max;
      const next: Span[] = b === last ? [[to, to]] : makes[0];
      makes.unshift(
        merge(
          overlap(
            can[i],
            next.map(([a, z]) => [a - b.hands - max, z - b.hands - b.min]),
          ),
        ),
      );
    }
    const starts: number[] = [];
    for (let i = 0; i < chain.length; i += 1) {
      const prev = chain[i - 1];
      const end = prev ? starts[i - 1] + prev.hands : 0;
      const start = prev
        ? nearest(overlap(makes[i], [[end + prev.min, end + prev.max]]), end + prev.wait)
        : (makes[0][0]?.[0] ?? null);
      if (start === null) return null;
      starts.push(start);
    }
    return starts;
  };

  /** The other steps, each as late as it can be: before what needs it, between everything else. */
  const withSides = (starts: number[] | null, to: number): Schedule | null => {
    if (!starts) return null;
    const moments = chain.map((b, i) => moment(b, starts[i]));
    for (const i of sides) {
      const users = moments.filter((m) => todo.includes(m.step) && needs(m.step).includes(i));
      let limit = Math.min(to, ...users.map((m) => m.at));
      let from = now;
      for (const n of needs(i)) {
        const own = blocks.get(n)!;
        const end = own[own.length - 1];
        const placed = moments.filter((m) => m.step === n).pop();
        // Sides are placed last to first, so what this one needs may not have a place yet: room
        // for it is checked when its own turn comes.
        if (end && placed) from = Math.max(from, placed.at + end.hands + end.min);
      }
      const own = blocks.get(i)!;
      for (let r = own.length - 1; r >= 0; r -= 1) {
        const b = own[r];
        const pin = pins[momentId(b)];
        const lowestStart = Math.max(
          from,
          b.from,
          ...(r < own.length - 1 ? [limit - b.max - b.hands] : []),
        );
        const start =
          latest(b, pin ?? limit - b.wait - b.hands, lowestStart, moments, quiet) ??
          // No room for the ideal wait: anything down to the shortest.
          latest(b, limit - b.min - b.hands, lowestStart, moments, quiet);
        if (start === null || (pin !== undefined && start !== pin)) return null;
        moments.push(moment(b, start));
        limit = start;
      }
    }
    return { ready: to, moments: moments.sort((a, b) => a.at - b.at) };
  };

  const can = reachable(now);
  const plan = (to: number): Schedule | null => {
    if (!chain.length) return withSides([], to);
    // In a cook under way, what's next follows from what's done, not from the ready time.
    if (!done) {
      const ideal = backwards(to, reachable(lowest));
      const planned = ideal && ideal[0] >= now ? withSides(ideal, to) : null;
      if (planned) return planned;
    }
    return withSides(forwards(to, can), to) ?? withSides(backwards(to, can), to);
  };

  const planned = plan(ready);
  if (planned) return planned;
  if (exact) return null;
  const soonest = last ? (can[chain.length - 1][0]?.[0] ?? Infinity) + last.hands + last.min : now;
  const step = 5 * MIN;
  for (let to = Math.max(ready, soonest); to < highest; to = (Math.floor(to / step) + 1) * step) {
    const later = plan(to);
    if (later) return later;
  }
  return quiet ? schedule(steps, { ready, now, quiet: null, first, done, pins }) : null;
}

export const momentId = ({ step, round }: { step: number; round: number }) => `${step}-${round}`;

const moment = ({ step, round, hands }: Block, at: number): Moment => ({ step, round, at, hands });

/** A step's repeats still to do. Without a range a wait is exactly what it says. */
function blocksOf({ timing }: Steps[number], step: number, done?: Progress): Block[] {
  const rounds = timing?.rounds.length ? timing.rounds : [{ wait: 0 }];
  // The repeat being waited on has its work behind it.
  const did = (done?.rounds[step] ?? 0) + (done?.waiting[step] === undefined ? 0 : 1);
  return rounds
    .map((r: { wait: number; min?: number; max?: number }, round) => ({
      ...{ step, round, hands: (timing?.handsOn ?? 0) * 1000, from: -Infinity },
      ...{ wait: r.wait * 1000, min: (r.min ?? r.wait) * 1000, max: (r.max ?? r.wait) * 1000 },
    }))
    .slice(did);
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

/** The last start up to `to` (and from `from`) whose work meets nobody else's, nor the night. */
function latest(
  b: Block,
  to: number,
  from: number,
  busy: Moment[],
  quiet: Quiet | null,
): number | null {
  const taken: Span[] = [
    ...busy.map((m): Span => [m.at, m.at + m.hands]),
    ...quietBetween(from, to + b.hands, quiet),
  ];
  let start = to;
  for (;;) {
    if (start < from) return null;
    const hit = taken.find(([a, z]) => start < z && start + b.hands > a);
    if (!hit) return start;
    start = hit[0] - b.hands;
  }
}
