/// <reference types="jest" />

import { SAMPLE_RECIPES } from '@/data/sample';

import { QUIET, schedule, type Schedule } from './schedule';

/** December 2026: the 23rd is a Wednesday, the 26th a Saturday. Hours and minutes, 24 h. */
const at = (day: number, time: string) => {
  const [h, m] = time.split(':').map(Number);
  return new Date(2026, 11, day, h, m).getTime();
};
const [WED, THU, FRI, SAT, SUN] = [23, 24, 25, 26, 27];
const READY = at(SAT, '19:00');
const EARLY = at(20, '12:00');

type Wait = [wait: number, min?: number, max?: number];
/** Steps one after another: hands-on minutes, then the waits after each repeat. */
const chain = (...steps: [hands: number, ...waits: Wait[]][]) =>
  steps.map(([hands, ...waits], i) => ({
    timing: {
      ...{ label: '', verb: '', handsOn: hands * 60, needs: i ? [i - 1] : [] },
      rounds: waits.map(([wait, min, max]) => ({
        wait: wait * 60,
        ...(min !== undefined && { min: min * 60, max: max! * 60 }),
      })),
    },
  }));

const h = 60;
const FOCACCIA = chain(
  [15, [45, 45, 60]],
  [5, [45, 45, 60], [45, 45, 60], [45, 45, 60], [60, 60, 120]],
  [5, [75, 60, 90]],
  [10, [25]],
  [5, [20, 20, 40]],
);
const POOLISH = chain(
  [10, [14 * h, 12 * h, 16 * h]],
  [15, [30, 30, 40]],
  [30, [2 * h, 2 * h, 2.5 * h]],
  [15, [2 * h, 2 * h, 4 * h]],
  [5, [45, 45, 60]],
  [20],
);
const LONG = chain(
  [20, [1 * h, 1 * h, 2 * h]],
  [15, [66 * h, 60 * h, 72 * h]],
  [5, [2 * h, 2 * h, 3 * h]],
  [5, [45, 45, 60]],
  [20],
);

const starts = (s: Schedule | null) => s?.moments.map((m) => m.at);

describe('ready at Saturday 7:00 PM', () => {
  it('focaccia', () => {
    const plan = schedule(FOCACCIA, { ready: READY, now: EARLY });
    expect(plan?.ready).toBe(READY);
    expect(starts(plan)).toEqual(
      ['12:05', '13:05', '13:55', '14:45', '15:35', '16:40', '18:00', '18:35'].map((t) =>
        at(SAT, t),
      ),
    );
  });

  it('poolish', () => {
    const plan = schedule(POOLISH, { ready: READY, now: EARLY });
    expect(starts(plan)).toEqual([
      at(FRI, '20:30'),
      ...['12:20', '13:05', '15:35', '17:50', '18:40'].map((t) => at(SAT, t)),
    ]);
  });

  it('72-hour', () => {
    const plan = schedule(LONG, { ready: READY, now: EARLY });
    expect(starts(plan)).toEqual([
      ...['19:30', '20:50'].map((t) => at(WED, t)),
      ...['15:45', '17:50', '18:40'].map((t) => at(SAT, t)),
    ]);
  });
});

it('72-hour pizza picked on Thursday evening is for Sunday, not Friday or Saturday', () => {
  const now = at(THU, '18:00');
  const forDay = (day: number) => schedule(LONG, { ready: at(day, '19:00'), now })!;
  expect(forDay(FRI).ready).toBe(at(SUN, '10:50'));
  expect(forDay(SAT).ready).toBe(at(SUN, '10:50'));
  expect(forDay(SUN).ready).toBe(at(SUN, '19:00'));
});

describe('running late', () => {
  // Fold 2 was due to be over at 2:00 PM; it's waiting now.
  const late = (time: string) =>
    schedule(FOCACCIA, {
      ready: READY,
      now: at(SAT, time),
      done: { finished: [0], rounds: { 1: 1 }, waiting: { 1: at(SAT, time) } },
    })!;

  it('by 40 minutes: every wait at its shortest, and ready at 7:25', () => {
    expect(late('14:40').ready).toBe(at(SAT, '19:25'));
  });

  it('by 10 minutes: a later wait gives, and it’s still ready at 7:00', () => {
    const plan = late('14:10');
    expect(plan.ready).toBe(READY);
    // Folds and their long rest as planned, the pan proof 65 minutes instead of 75.
    expect(starts(plan)).toEqual(
      ['14:55', '15:45', '16:50', '18:00', '18:35'].map((t) => at(SAT, t)),
    );
  });
});

describe('what’s before a long rest', () => {
  const plan = (now: number, begins = {}, ready = READY) =>
    schedule(DOUGH, { ready, now, begins })!;
  // No range given: 20 hours can be 16 to 24.
  const DOUGH = chain([20, [30]], [10, [20 * h]], [5, [3 * h]]);
  const [first, shape] = [0, 2];

  it('starts at 7:30 PM, and what’s after it stays tied to the ready time', () => {
    const { moments, parts } = plan(EARLY);
    expect(moments[first].at).toBe(at(FRI, '19:30'));
    expect(moments[1].at).toBe(at(FRI, '20:20'));
    expect(moments[shape].at).toBe(at(SAT, '15:55'));
    // Every half hour from 24 hours before to 10:30 PM, when it's over.
    expect(parts).toMatchObject([{ step: 0, at: at(FRI, '19:30') }]);
    expect(parts[0].choices[0]).toBe(at(FRI, '15:00'));
    expect(parts[0].choices.at(-1)).toBe(at(FRI, '21:30'));
  });

  it('starts now once that’s gone by', () =>
    expect(plan(at(FRI, '20:10')).moments[first].at).toBe(at(FRI, '20:10')));

  it('starts when you choose, while it fits', () => {
    const nine = { 0: 21 * 60 };
    expect(plan(EARLY, nine).moments[first].at).toBe(at(FRI, '21:00'));
    expect(plan(EARLY, nine, at(SUN, '19:00')).moments[first].at).toBe(at(SAT, '21:00'));
    // At noon the rest would be over 24 hours.
    expect(plan(EARLY, { 0: 12 * 60 }).moments[first].at).toBe(at(FRI, '19:30'));
  });

  it('is as near to it as the rest lets it be', () => {
    // For 11 in the morning: 16 hours before 7:55.
    const early = plan(EARLY, {}, at(SAT, '11:00')).moments;
    expect(early[first].at).toBe(at(FRI, '14:30'));
    expect(early[shape].at).toBe(at(SAT, '07:55'));
  });

  it('once under way, the rest gives and the rest of the plan doesn’t', () => {
    const done = { finished: [0], rounds: {}, waiting: { 1: at(FRI, '21:40') } };
    const left = schedule(DOUGH, { ready: READY, now: at(FRI, '21:45'), done })!;
    expect(starts(left)).toEqual([at(SAT, '15:55')]);
  });
});

describe('any ready time', () => {
  const recipes = { FOCACCIA, POOLISH, LONG };
  const cases = Object.entries(recipes).flatMap(([name, steps]) =>
    Array.from({ length: 24 }, (_, hour) => [name, hour, steps] as const),
  );
  it.each(cases)('%s from %i:20 keeps to the waits and the nights', (_, hour, steps) => {
    const now = at(WED, `${hour}:20`);
    for (const ready of [at(THU, '09:00'), at(FRI, '12:30'), at(SAT, '19:00')]) {
      const plan = schedule(steps, { ready, now })!;
      expect(plan.ready).toBeGreaterThanOrEqual(ready);
      const all = steps.flatMap((s) =>
        s.timing.rounds.length ? s.timing.rounds : [{ wait: 0, min: 0, max: 0 }],
      );
      plan.moments.forEach((m, i) => {
        expect(m.at).toBeGreaterThanOrEqual(now);
        const start = new Date(m.at).getHours() * 60 + new Date(m.at).getMinutes();
        const end = start + m.hands / 60_000;
        expect(start >= QUIET.to && end <= QUIET.from).toBe(true);
        const next = plan.moments[i + 1];
        const {
          wait,
          min = wait,
          max = wait,
        } = all[i] as { wait: number; min?: number; max?: number };
        if (!next) return;
        const waited = (next.at - m.at - m.hands) / 1000;
        expect(waited).toBeGreaterThanOrEqual(min);
        expect(waited).toBeLessThanOrEqual(max);
      });
    }
  });
});

describe('steps that don’t need each other', () => {
  const { chapters } = SAMPLE_RECIPES.find((r) => r.id === 'r-focaccia')!;

  it('puts the garlic oil in the last rest before the bake', () => {
    const plan = schedule(chapters, { ready: READY, now: EARLY, first: 1 })!;
    expect(plan.ready).toBe(READY);
    expect(plan.moments.find((m) => m.step === 4)?.at).toBe(at(SAT, '17:55'));
    expect(plan.moments[0].at).toBe(at(SAT, '12:05'));
  });

  it('makes room before the start when there are no rests', () => {
    const steps = chain([10], [10], [30]);
    steps[1].timing.needs = [];
    steps[2].timing.needs = [0, 1];
    const plan = schedule(steps, { ready: READY, now: EARLY })!;
    expect(starts(plan)).toEqual(['18:10', '18:20', '18:30'].map((t) => at(SAT, t)));
    // Starting now, ready moves so nothing overlaps.
    expect(schedule(steps, { ready: READY, now: at(SAT, '18:30') })?.ready).toBe(at(SAT, '19:20'));
  });
});

it('has nothing to say once everything is done', () => {
  const done = { finished: [0, 1, 2, 3, 4], rounds: {}, waiting: {} };
  expect(schedule(FOCACCIA, { ready: READY, now: EARLY, done })?.moments).toEqual([]);
});

it('is quick enough to work out while you choose', () => {
  const from = performance.now();
  for (let i = 0; i < 20; i += 1)
    schedule(LONG, { ready: at(FRI, '09:00'), now: at(THU, '18:00') });
  expect((performance.now() - from) / 20).toBeLessThan(50);
});
