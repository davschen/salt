/// <reference types="jest" />
import type { Chapter, Timing } from '@/data';
import { SAMPLE_RECIPES } from '@/data/sample';

import { duration, totalTime } from './timing';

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
    expect(duration(totalTime(focaccia.chapters)!)).toBe('6 h 55 min');
  });
});

it.each([
  [20, '1 min'],
  [2700, '45 min'],
  [3600, '1 h'],
  [3900, '1 h 5 min'],
  [86_400, '1 day'],
  [237_900, '2 days 18 h'],
])('says %d seconds as %s', (seconds, text) => expect(duration(seconds)).toBe(text));
