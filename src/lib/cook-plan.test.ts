import { addDays, type Chapter } from '@/data';
import { SAMPLE_RECIPES } from '@/data/sample';

import {
  dayHeading,
  isLong,
  missedFrom,
  planFor,
  readyOn,
  startBy,
  startedNow,
  stepNames,
  when,
} from './cook-plan';
import { stretchesOf, waitOf } from './stretches';
import { howLong } from './timing';

const MIN = 60;
const HOUR = 60 * MIN;
const step = (verb: string, handsOn = 0, waits: number[] = [], text = ''): Chapter => ({
  ...{ start: 0, text, ingredients: [] },
  timing: { verb, label: 'Dough', handsOn, rounds: waits.map((wait) => ({ wait })), needs: [] },
});
describe('the times that work', () => {
  const long = SAMPLE_RECIPES.filter((r) => isLong(r.chapters));
  it.each(long.flatMap((r) => [9, 15, 21].map((h) => [r.title, h, r] as const)))(
    '%s from %i:00: one stretch a day, and exactly what a schedule can be made for',
    (_, h, recipe) => {
      const now = new Date(2026, 11, 24, h).getTime();
      const on = readyOn(recipe, undefined, now);
      let some = 0;
      for (let d = 0; d < 7; d += 1) {
        const day = addDays('2026-12-24', d);
        const times = on(day);
        if (times) some += 1;
        for (let q = 0; q < 96; q += 1) {
          const ready = new Date(2026, 11, 24 + d, 0, q * 15).getTime();
          const works = planFor(recipe, undefined, now, { ready, exact: true }) !== null;
          const said = times !== null && ready >= times.first && ready <= times.last;
          if (works !== said) throw new Error(`${day} ${q / 4}: ${works}, not ${said}`);
        }
      }
      expect(some).toBeGreaterThan(2);
    },
  );

  it('doesn’t offer the middle of the night', () => {
    // Shaped at 10 in the evening, and three hours to go.
    const shape = step('Shape', 5 * MIN, [3 * HOUR]);
    const on = readyOn(
      { intro: false, chapters: [shape] },
      undefined,
      new Date(2026, 11, 24, 9).getTime(),
    );
    const at = (h: number, m: number) => new Date(2026, 11, 26, h, m).getTime();
    expect(on('2026-12-26')).toEqual({ first: at(10, 15), last: at(23, 45) });
  });

  it('is quick enough for two months of days', () => {
    const from = performance.now();
    const on = readyOn(long[0], undefined, new Date(2026, 11, 24, 9).getTime());
    for (let d = 0; d < 60; d += 1) expect(on(addDays('2026-12-26', d))).not.toBeNull();
    expect(performance.now() - from).toBeLessThan(200);
  });
});

it('says today, tomorrow or the day', () => {
  const at = (d: number, h = 19) => new Date(2026, 11, d, h).getTime();
  const says = [24, 25, 26].map((d) => when(at(d), at(24, 9)).replace(/\u202f/g, ' '));
  expect(says).toEqual(['at 7:00 PM', 'tomorrow at 7:00 PM', 'Sat, 12/26, 7:00 PM']);
  expect([24, 25, 26].map((d) => dayHeading(at(d), at(24, 23)))).toEqual([
    ...['Today', 'Tomorrow', 'Sat, 12/26'],
  ]);
});

it('names steps the short way', () => {
  expect([[8], [5, 6], [1, 2, 3, 4, 5], [1, 2, 3, 5], [1, 2, 4]].map(stepNames)).toEqual([
    ...['Step 8', 'Steps 5 and 6', 'Steps 1 to 5', 'Steps 1 to 3 and 5', 'Steps 1, 2 and 4'],
  ]);
});

it('says to start on the quarter before', () => {
  const at = new Date(2026, 11, 23, 12, 5).getTime();
  const moments = [{ step: 1, round: 0, at, hands: 0 }];
  expect(startBy({ ready: at, moments, parts: [] })).toBe(new Date(2026, 11, 23, 12, 0).getTime());
});

describe('a night in the middle', () => {
  const day = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();
  /** What salt reads can miss what a step needs, and here it does: `needs` says nearly nothing. */
  const of = (s: Chapter, more: object = {}): Chapter => ({
    ...s,
    timing: { ...s.timing!, ...more },
  });
  const chapters = [
    step('Score', 5 * MIN),
    step('Simmer', 3 * MIN),
    of(step('Dry', 5 * MIN), { rounds: [{ wait: 12 * HOUR, overnight: true }], needs: [1] }),
    of(step('Roast', MIN), { about: 75 * MIN, needs: [0] }),
    step('Chop', 5 * MIN),
    of(step('Crisp', MIN), { about: 10 * MIN, needs: [3] }),
    of(step('Slice', 5 * MIN), { needs: [5] }),
  ];
  const recipe = { intro: false, chapters };
  const at = (ready: number, now = day(21, 9)) => planFor(recipe, undefined, now, { ready })!;

  it('cooks everything before it that evening, and everything after it the next day', () => {
    const plan = at(day(26, 19));
    expect(plan.moments.map((m) => m.step)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(stretchesOf(recipe, plan)).toMatchObject([
      { words: 'Score and simmer', start: day(25, 19, 30) },
      { words: 'Rest overnight', between: true },
      // The chopping goes by while it roasts.
      { words: 'Roast and crisp', start: day(26, 17) },
    ]);
    expect(howLong(chapters)).toBe('about 2h 5m, plus overnight');
  });

  it('is the evening before for a breakfast too', () =>
    expect(startBy(at(day(26, 9)))).toBe(day(25, 19, 30)));

  it('needs an evening: on the day itself it’s for tomorrow', () => {
    const now = day(26, 10);
    expect(planFor(recipe, undefined, now, { ready: day(26, 19), exact: true })).toBeNull();
    expect(at(day(26, 19), now).ready).toBeGreaterThan(day(27, 8));
    expect(at(day(27, 19), now).ready).toBe(day(27, 19));
  });

  it('is over when the plan goes on, also when you’re late in the evening', () => {
    const cook = { step: 2, rounds: {}, serves: 4, finished: [0, 1], timers: [], at: 0 };
    const now = day(25, 23, 30);
    const plan = planFor(recipe, { ...cook, readyAt: day(26, 19) }, now)!;
    expect([plan.ready, waitOf(recipe, plan, { ...cook, readyAt: null }, now, 2)?.until]).toEqual([
      ...[day(26, 19), day(26, 17)],
    ]);
  });
});

describe('a planned start that’s late', () => {
  const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();
  const wellington = { intro: false, chapters: [step('Cook', 2.5 * HOUR)] };
  const is = (recipe: typeof wellington, readyAt: number, now: number) =>
    startedNow(recipe, { readyAt }, now)!.is;

  it('is on time for a quarter of an hour, late for an hour, then missed', () => {
    const lunch = at(25, 12, 30);
    const says = [
      [10, 0],
      [10, 14],
      [10, 15],
      [11, 0],
      [11, 1],
    ].map(([h, m]) => is(wellington, lunch, at(25, h, m)));
    expect(says).toEqual(['on time', 'on time', 'late', 'late', 'missed']);
    expect(startedNow(wellington, { readyAt: lunch }, at(25, 10, 15))!.ready).toBe(at(25, 12, 45));
    expect(missedFrom(wellington, { readyAt: lunch }, at(25, 10))).toBe(at(25, 11, 1));
  });

  it('with a night’s rest it’s missed once it would be another day', () => {
    const bread = {
      intro: false,
      chapters: [step('Mix', 30 * MIN, [12 * HOUR]), step('Bake', HOUR)],
    };
    const ready = at(26, 23);
    const plan = planFor(bread, undefined, at(25, 9), { ready })!;
    const from = missedFrom(bread, { readyAt: ready }, startBy(plan)!);
    expect(is(bread, ready, from - 60_000)).not.toBe('missed');
    const late = startedNow(bread, { readyAt: ready }, from)!;
    expect(late.is).toBe('missed');
    expect(new Date(late.ready).getDate()).toBe(27);
  });

  // About 30 ms each here; GitHub's machines take three times that when they're busy.
  it('is quick for a full calendar', () => {
    const long = SAMPLE_RECIPES.filter((r) => isLong(r.chapters));
    const from = performance.now();
    for (const r of long) missedFrom(r, { readyAt: at(26, 19) }, at(25, 19));
    expect((performance.now() - from) / long.length).toBeLessThan(250);
  });
});
