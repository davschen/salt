/// <reference types="jest" />
import type { Chapter, Timing } from '@/data';
import { SAMPLE_RECIPES } from '@/data/sample';

import { describeTiming, duration, needsOf, parseDuration, parseWait, totalTime } from './timing';

const step = (timing?: Partial<Timing>): Chapter => ({
  start: 0,
  text: '',
  ingredients: [],
  timing: timing && { label: '', verb: '', handsOn: 0, rounds: [], needs: [], ...timing },
});

describe('totalTime', () => {
  it('is unknown without any timing', () => expect(totalTime([step(), step()])).toBeNull());

  it('adds up what follows on, and overlaps what doesn’t', () => {
    const boil = step({ handsOn: 60, rounds: [{ wait: 600 }] });
    const sauce = step({ handsOn: 300 });
    const toss = step({ handsOn: 60, needs: [0, 1] });
    expect(totalTime([boil, sauce, toss])).toBe(720);
  });

  it('can’t be shorter than the work itself', () =>
    expect(totalTime([step({ handsOn: 300 }), step({ handsOn: 300 })])).toBe(600));

  it('counts each of the focaccia’s folds', () => {
    const focaccia = SAMPLE_RECIPES.find((r) => r.id === 'r-focaccia')!;
    expect(focaccia.chapters[2].timing?.rounds.map((r) => r.wait / 60)).toEqual([45, 45, 45, 60]);
    expect(duration(totalTime(focaccia.chapters)!)).toBe('6h 55m');
  });
});

it.each([
  [20, '1 min'],
  [2700, '45 min'],
  [3600, '1h'],
  [3900, '1h 5m'],
  [86_400, '1 day'],
  [237_900, '2 days 18h'],
])('says %d seconds as %s', (seconds, text) => expect(duration(seconds)).toBe(text));

it.each([
  ['45', 2700],
  ['45 min', 2700],
  ['5 h', 18_000],
  ['1h 15m', 4500],
  ['1h 30', 5400],
  ['1:30', 5400],
  ['1.5 hours', 5400],
  ['2 days 6 hours', 194_400],
  ['none', 0],
  ['a while', null],
  ['2 cups', null],
  ['9 days', null],
  ['', null],
])('reads "%s"', (text, seconds) => expect(parseDuration(text)).toBe(seconds));

describe('a step’s timing in words', () => {
  const fold = (...waits: number[]): Timing => ({
    ...{ label: 'Dough', verb: 'Fold', handsOn: 300, needs: [] },
    rounds: waits.map((w) => ({ wait: w * 60 })),
  });
  it.each([
    [fold(45, 45, 45, 45), 'Fold every 45 min, 4 times'],
    [fold(45, 45, 45, 60), 'Fold every 45 min, 4 times, then 1h'],
    [fold(45, 45, 45, 0), 'Fold every 45 min, 4 times'],
    [fold(0, 0), 'Fold 2 times'],
    [{ ...fold(25), verb: 'Bake' }, 'Bake 25 min'],
    [{ ...fold(15, 60), verb: 'Roast' }, 'Roast 15 min, then 1h'],
    [{ ...fold(15, 60, 5), verb: 'Roast' }, 'Roast 15 min, then 1h, then 5 min'],
    [{ ...fold(30, 30), verb: 'Flip' }, 'Flip every 30 min, 2 times'],
    [fold(0, 60), 'Fold 2 times, then 1h'],
    [{ ...fold(0), verb: 'Bake' }, 'Bake'],
    [{ ...fold(), verb: 'Chill', rounds: [parseWait('Overnight')!] }, 'Chill overnight'],
  ])('%#', (timing, words) => {
    expect(describeTiming(timing)).toBe(words);
  });
});

it('makes a step wait for a night, or for a rest nobody asks for, whatever its timing says', () => {
  const night = step({ verb: 'Chill', rounds: [{ wait: 1, overnight: true }] });
  expect(needsOf([step({}), night, step({}), step({ needs: [2] })])).toEqual([[], [], [1], [2, 1]]);
  const rise = step({ verb: 'Rise', rounds: [{ wait: 3600 }] });
  expect(needsOf([rise, step({}), step({})])).toEqual([[], [0], []]);
  // Something else needs it, or it's on the heat: get on with the rest meanwhile.
  expect(needsOf([rise, step({}), step({ needs: [0] })])[1]).toEqual([]);
  expect(needsOf([{ ...rise, timing: { ...rise.timing!, verb: 'Roast' } }, step({})])[1]).toEqual(
    [],
  );
});
