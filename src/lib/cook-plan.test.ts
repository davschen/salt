import type { Chapter } from '@/data';
import { SAMPLE_RECIPES } from '@/data/sample';

import { planFor, startBy, stepNames, stretchesOf } from './cook-plan';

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
  return stretchesOf(recipe, plan);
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
    { seconds: 12 * HOUR },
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
    { seconds: 10 * MIN, steps: [1, 2] },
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
    { seconds: 135 * MIN, steps: [1, 2], again: 'a fold every 45 min' },
    { seconds: HOUR },
    { seconds: HOUR, steps: [3] },
  ]);
  // Cooling for a moment before serving isn't a rest; for an hour it is.
  expect(told(step('Bake', 0, [2 * HOUR]), step('Cool', 0, [15 * MIN]))).toHaveLength(1);
  expect(told(step('Bake', 0, [2 * HOUR]), step('Cool', 0, [HOUR]))).toHaveLength(2);
});

it('adds up to the plan of every long recipe', () => {
  const now = new Date(2026, 11, 21, 9).getTime();
  for (const recipe of SAMPLE_RECIPES) {
    const plan = planFor(recipe, undefined, now, { ready: now + 5 * DAY * 1000 });
    if (!plan) continue;
    const sum = stretchesOf(recipe, plan).reduce((all, s) => all + s.seconds, 0);
    const whole = (plan.ready - plan.moments[0].at) / 1000;
    expect(Math.abs(sum - whole)).toBeLessThan(HOUR);
  }
});

it('names steps the short way', () => {
  expect([[8], [5, 6], [1, 2, 3, 4, 5], [1, 2, 3, 5], [1, 2, 4]].map(stepNames)).toEqual([
    ...['Step 8', 'Steps 5 and 6', 'Steps 1 to 5', 'Steps 1 to 3 and 5', 'Steps 1, 2 and 4'],
  ]);
});

it('says to start on the quarter before', () => {
  const at = new Date(2026, 11, 23, 12, 5).getTime();
  const moments = [{ step: 1, round: 0, at, hands: 0 }];
  expect(startBy({ ready: at, moments })).toBe(new Date(2026, 11, 23, 12, 0).getTime());
});
