import { addDays, type Chapter } from '@/data';
import { SAMPLE_RECIPES } from '@/data/sample';

import {
  dayHeading,
  fromTo,
  nightOver,
  when,
  planFor,
  startBy,
  stepNames,
  stretchesOf,
  isLong,
  readyOn,
} from './cook-plan';
import { howLong } from './timing';

const MIN = 60;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const step = (verb: string, handsOn = 0, waits: number[] = [], text = ''): Chapter => ({
  ...{ start: 0, text, ingredients: [] },
  timing: { verb, label: 'Dough', handsOn, rounds: waits.map((wait) => ({ wait })), needs: [] },
});
/** One after the other, ready on Saturday evening the 26th. */
const told = (...steps: Chapter[]) => {
  const chapters = steps.map((s, i) => ({
    ...s,
    timing: s.timing && { ...s.timing, needs: i ? [i - 1] : [] },
  }));
  const recipe = { intro: false, chapters };
  const [now, ready] = [21, 26].map((day) => new Date(2026, 11, day, 19).getTime());
  const plan = planFor(recipe, undefined, now, { ready })!;
  return stretchesOf(recipe, plan).map(({ from, to, steps, again }) => ({
    seconds: (to - from) / 1000,
    ...(steps && { steps }),
    ...(again && { again }),
  }));
};

it('tells a plan as cooking, rest and cooking', () => {
  expect(
    told(
      step('Mix', 10 * MIN),
      step('Chill', 0, [12 * HOUR]),
      step('Roast', 5 * MIN, [15 * MIN, HOUR], 'Roast at 200°C for 15 minutes, then an hour'),
    ),
  ).toEqual([
    { seconds: 10 * MIN, steps: [1] },
    // Twelve hours can be ten: that keeps it out of the night.
    { seconds: 10 * HOUR + 25 * MIN },
    { seconds: 85 * MIN, steps: [3] },
  ]);
});

it('knows what cooks from what rests, as salt read them from real recipes', () => {
  // Kneading is all work; what's balled three hours before baking rests.
  expect(
    told(
      step('Knead', 0, [6 * MIN], 'Knead the dough for 5-7 minutes'),
      step('Ball', 5 * MIN, [3 * HOUR], 'Ball it 3 hours before baking it'),
      step('Bake', 5 * MIN, [10 * MIN]),
    ),
  ).toEqual([
    // Eleven minutes, from the quarter before.
    { seconds: 15 * MIN, steps: [1, 2] },
    { seconds: 3 * HOUR },
    { seconds: 15 * MIN, steps: [3] },
  ]);
  const put = (text: string) => told(step('Put', 5 * MIN, [3 * HOUR], text)).map((s) => s.steps);
  expect(put('Put it in the oven to bake')).toEqual([[1]]);
  expect(put('Put it in the fridge')).toEqual([[1], undefined]);
});

it('keeps a short wait and something done again in one stretch', () => {
  const fold = step('Fold', 5 * MIN, [45 * MIN, 45 * MIN, HOUR]);
  expect(told(step('Mix', 10 * MIN, [20 * MIN]), fold, step('Bake', 0, [HOUR]))).toEqual([
    // 10 and 20, then three folds with 45 between them.
    { seconds: 135 * MIN, steps: [1, 2], again: 'Fold every 45 min, 3 times' },
    { seconds: HOUR },
    { seconds: HOUR, steps: [3] },
  ]);
  // Cooling for a moment before serving isn't a rest; for an hour it is.
  expect(told(step('Bake', 0, [2 * HOUR]), step('Cool', 0, [15 * MIN]))).toHaveLength(1);
  expect(told(step('Bake', 0, [2 * HOUR]), step('Cool', 0, [HOUR]))).toHaveLength(2);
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

it('goes from the start of every long recipe to its end without a gap', () => {
  const now = new Date(2026, 11, 21, 9).getTime();
  for (const recipe of SAMPLE_RECIPES) {
    const plan = planFor(recipe, undefined, now, { ready: now + 5 * DAY * 1000 });
    if (!plan) continue;
    const all = stretchesOf(recipe, plan);
    expect([all[0].from, all.at(-1)!.to]).toEqual([startBy(plan), plan.ready]);
    all.slice(1).forEach((s, i) => expect(s.from).toBe(all[i].to));
  }
});

it('says what you do, with no minutes of ours, as salt read a real dough', () => {
  const does = (s: Chapter, what: string) => ({ ...s, timing: { ...s.timing!, does: what } });
  const chapters = [
    step('Mix', 4 * MIN),
    step('Knead', 6 * MIN, [5 * MIN]),
    does(step('Rest', 30, [30 * MIN]), 'Cover'),
    step('Stretch', 4 * MIN),
    step('Fold', 4 * MIN),
    does(step('Rest', 30, [20 * HOUR]), 'Cover'),
    does(step('Rest', 2 * MIN, [3 * HOUR]), 'Shape'),
  ].map((s, i) => ({ ...s, timing: { ...s.timing!, needs: i ? [i - 1] : [] } }));
  const recipe = { intro: false, chapters };
  const [now, ready] = [21, 26].map((d) => new Date(2026, 11, d, 19).getTime());
  const told = stretchesOf(recipe, planFor(recipe, undefined, now, { ready })!);
  expect(told.map((s) => s.words)).toEqual([
    ...['Mix and knead', 'Rest 30 min', 'Stretch and fold'],
    ...['Rest about 20 h', 'Shape', 'Rest 3 h'],
  ]);
  expect(told.map((s) => Boolean(s.between))).toEqual([false, false, false, true, false, false]);
  expect(told.map((s) => Boolean(s.part))).toEqual([true, false, false, false, false, false]);
  expect(told[0].start).toBe(new Date(2026, 11, 25, 19, 30).getTime());
});

it('says how often something’s done, how long the recipe has it on the heat, and step numbers only without a verb', () => {
  const words = (...steps: Chapter[]) => {
    const recipe = { intro: false, chapters: steps };
    const [now, ready] = [21, 26].map((d) => new Date(2026, 11, d, 19).getTime());
    return stretchesOf(recipe, planFor(recipe, undefined, now, { ready })!)[0].words;
  };
  const fold = step('Fold', 5 * MIN, [45 * MIN, 45 * MIN, 45 * MIN, HOUR]);
  expect(words(fold)).toBe('Fold every 45 min, 4 times');
  const roast = step('Roast', 5 * MIN, [15 * MIN, 2 * HOUR]);
  expect(words(step('Chop', 10 * MIN), roast)).toBe('Roast for 2 h 15 min');
  // Nobody says how long: it isn't told.
  const guess = { ...step('Bake', MIN), timing: { ...step('Bake', MIN).timing!, about: 2 * HOUR } };
  expect(words(step('Chop', 10 * MIN), guess)).toBe('Chop and bake');
  expect(words(step('Rest', 5 * MIN, [3 * HOUR]))).toBe('Step 1');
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
      {
        from: day(25, 19, 30),
        to: day(25, 19, 45),
        steps: [1, 2, 3],
        words: 'Score and simmer',
      },
      { overnight: true, between: true, words: 'Rest overnight' },
      // The chopping goes by while it roasts.
      { from: day(26, 17, 5), to: day(26, 19), steps: [4, 5, 6, 7], about: true },
    ]);
    expect(howLong(chapters)).toBe('about 2 h 5 min, plus overnight');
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
    expect([plan.ready, nightOver(plan, 2)]).toEqual([day(26, 19), day(26, 17)]);
  });

  it('says from when to when, and the day once it’s another', () => {
    const plain = (s: string) => s.replace(/\u202f/g, ' ');
    const says = (from: number, to: number) => plain(fromTo(from, to, day(26, 8)));
    expect(says(day(26, 17, 20), day(26, 19))).toBe('5:20 to 7:00 PM');
    expect(says(day(26, 11, 30), day(26, 12, 10))).toBe('11:30 AM to 12:10 PM');
    expect(says(day(25, 21), day(25, 22))).toBe('Fri, 12/25, 9:00 to 10:00 PM');
  });
});
