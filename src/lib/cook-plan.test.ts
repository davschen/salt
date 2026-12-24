import type { Chapter } from '@/data';

import { startBy, timesOf } from './cook-plan';

const MIN = 60;
const HOUR = 60 * MIN;
const step = (verb: string, wait: number, text = '', handsOn = 0): Chapter => ({
  ...{ start: 0, text, ingredients: [] },
  timing: { verb, label: 'Dough', handsOn, rounds: [{ wait }], needs: [] },
});

it('tells resting from cooking', () => {
  // As salt read them from real recipes.
  expect(
    timesOf([
      step('Knead', 6 * MIN, 'Knead the dough for 5-7 minutes'),
      step('Rest', 20 * HOUR, 'Rest on countertop overnight for 20 hours or so'),
      step('Ball', 3 * HOUR, 'Ball it 3 hours before baking it'),
      step('Roast', 75 * MIN, 'Roast at 200°C for 15 minutes, then at 160°C for an hour'),
    ]),
  ).toEqual({ resting: 23 * HOUR, cooking: 80 * MIN });
  expect(timesOf([step('Put', HOUR, 'Put it in the oven to bake')]).cooking).toBe(HOUR);
  expect(timesOf([step('Put', HOUR, 'Put it in the fridge')]).resting).toBe(HOUR);
});

it('rounds to 5 minutes, and to half hours above 3 hours', () => {
  expect(timesOf([step('Bake', 23 * MIN)])).toEqual({ cooking: 25 * MIN, resting: 0 });
  expect(timesOf([step('Chill', 10 * HOUR + 12 * MIN)]).resting).toBe(10 * HOUR);
  // Short, but not nothing.
  expect(timesOf([step('Chill', MIN)]).resting).toBe(5 * MIN);
});

it('says to start on the quarter before', () => {
  const at = new Date(2026, 11, 23, 12, 5).getTime();
  const moments = [{ step: 1, round: 0, at, hands: 0 }];
  expect(startBy({ ready: at, moments })).toBe(new Date(2026, 11, 23, 12, 0).getTime());
});
