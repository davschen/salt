/// <reference types="jest" />
import type { Chapter } from '@/data';
import { SAMPLE_RECIPES } from '@/data/sample';

import { useCookStore, type Cooking, type CookTimer } from './cooks';
import {
  addMinute,
  agoWords,
  contrast,
  doneLine,
  finishRound,
  hearTimers,
  ingOf,
  left,
  meanwhile,
  nextStep,
  nextWhen,
  pauseTimer,
  resumeTimer,
  startTimer,
  timeLeft,
  timerColors,
  untilWhen,
} from './timers';

const NOW = new Date('2026-12-22T15:00:00').getTime();
const MIN = 60_000;
const cook = () => useCookStore.getState().cooks.r;
const timer = () => cook().timers[0];

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  const cook = { step: 1, rounds: {}, serves: 8, finished: [], timers: [], readyAt: null, at: NOW };
  useCookStore.setState({ cooks: { r: cook } });
});
afterEach(() => jest.useRealTimers());

const start = (round: number, ms: number) =>
  startTimer('r', {
    step: 2,
    round,
    label: 'Dough',
    notice: { title: '', body: '' },
    ms,
  });

describe('a timer', () => {
  it('counts from its end time, so time away is counted too', () => {
    start(0, 45 * MIN);
    expect(timer()).toMatchObject({ step: 2, round: 0, endsAt: NOW + 45 * MIN });
    jest.setSystemTime(NOW + 30 * MIN);
    expect(left(timer(), Date.now())).toBe(15 * MIN);
  });

  it('pauses, takes a minute more, and goes on', () => {
    start(0, 10 * MIN);
    jest.setSystemTime(NOW + 4 * MIN);
    pauseTimer('r', timer().id);
    jest.setSystemTime(NOW + 60 * MIN);
    addMinute('r', timer().id);
    expect(left(timer(), Date.now())).toBe(7 * MIN);
    resumeTimer('r', timer().id);
    expect(timer()).toMatchObject({
      endsAt: NOW + 67 * MIN,
      notice: { title: '', body: '' },
      total: 11 * MIN,
    });
    expect(timer().paused).toBeUndefined();
  });

  it('stops ringing once tapped, and +1 min from zero starts it again', () => {
    start(0, MIN);
    jest.setSystemTime(NOW + 5 * MIN);
    hearTimers();
    expect(timer().heard).toBe(true);
    addMinute('r', timer().id);
    expect(timer()).toMatchObject({ endsAt: NOW + 6 * MIN, total: MIN });
    expect(timer().heard).toBeUndefined();
  });

  it('shows a countdown under an hour, and when it’s ready before that', () => {
    const t = (ms: number): CookTimer => ({
      ...{
        id: '',
        step: 1,
        round: 0,
        label: 'Dough',
        notice: { title: '', body: '' },
        total: ms,
        endsAt: NOW + ms,
      },
    });
    expect(timeLeft(t(4 * MIN + 10_000), NOW)).toBe('4:10');
    expect(timeLeft(t(-5000), NOW)).toBe('0:00');
    expect(timeLeft(t(75 * MIN), NOW)).toMatch(/^4:15\sPM$/);
  });
});

describe('the focaccia, steps in order', () => {
  const { chapters } = SAMPLE_RECIPES.find((r) => r.id === 'r-focaccia')!;
  const at = (finished: number[], timers: Partial<CookTimer>[] = []): Cooking => ({
    ...{ step: null, rounds: {}, serves: 8, readyAt: null, at: 0 },
    ...{ finished, timers: timers as CookTimer[] },
  });

  it('offers only what can start while the dough rests: the garlic oil', () => {
    expect(meanwhile(chapters, at([], [{ step: 1 }]), 1, 1)).toEqual([4]);
    expect(meanwhile(chapters, at([4], [{ step: 1 }]), 1, 1)).toEqual([]);
  });

  it('goes back to the dough after the oil, not on to baking', () => {
    expect(nextStep(chapters, at([1], [{ step: 2, endsAt: 1 }]), 4, 1)).toBe(2);
    expect(nextStep(chapters, at([1, 2, 4]), 3, 1)).toBe(5);
    expect(nextStep(chapters, at([1, 2, 3, 5]), 6, 1)).toBe(4);
    expect(nextStep(chapters, at([1, 2, 3, 4, 5]), 6, 1)).toBeNull();
  });

  it('counts four folds, then the step is finished', () => {
    for (const n of [1, 2, 3, 4]) {
      start(n - 1, MIN);
      expect(doneLine(timer(), chapters, 0)).toBe(
        n < 4 ? `Time for the ${['', 'second', 'third', 'fourth'][n]} fold` : 'Time to pan',
      );
      finishRound('r', 2, 4);
      expect(cook()).toMatchObject({ rounds: { 2: n }, timers: [], finished: n < 4 ? [] : [2] });
    }
  });

  it('goes back to the step for another wait, when nothing is done again', () => {
    const timing = { label: 'Duck', verb: 'Roast', handsOn: 0, needs: [] };
    const roast = { ...timing, rounds: [{ wait: 900 }, { wait: 3600 }] };
    const steps: Chapter[] = [
      { start: 0, text: '', ingredients: [] },
      { start: 5, text: '', ingredients: [], timing: roast },
    ];
    const at = { step: 1, label: 'Duck' };
    expect(doneLine({ ...at, round: 0 }, steps, 1)).toBe('Time for step 1');
    expect(doneLine({ ...at, round: 1 }, steps, 1)).toBe('Done roasting');
  });

  it('just goes along a recipe without timing', () => {
    const plain = [1, 2, 3].map((): Chapter => ({ start: 0, text: '', ingredients: [] }));
    expect(nextStep(plain, at([0, 1]), 0, 0)).toBe(1);
    expect(nextStep(plain, at([]), 2, 0)).toBeNull();
  });
});

it('says what’s done from the verb', () => {
  expect(['Simmer', 'Bake', 'Fry', 'Set', 'Boil', 'Air fry', 'Rest'].map(ingOf)).toEqual([
    ...['Simmering', 'Baking', 'Frying', 'Setting', 'Boiling', 'Air frying', 'Resting'],
  ]);
  const plain: Chapter[] = [{ start: 0, text: '', ingredients: [] }];
  expect(doneLine({ step: 0, round: 0, label: 'Sauce' }, plain, 0)).toBe('Time’s up');
  expect([200, 12_900, 185_000, 7_300_000].map(agoWords)).toEqual([
    ...['1 sec ago', '12 sec ago', '3 min ago', '2 h ago'],
  ]);
});

describe('a timer’s colours', () => {
  // The tokens' values, to check the text against.
  // eslint-disable-next-line no-restricted-syntax
  const c = { rest: '#332c26', due: '#e8743b', done: '#474b22', dark: '#1f1a17', light: '#f4ece0' };
  it('stays dark, turns over the last minute, and is olive at zero', () => {
    expect(timerColors(5 * MIN, c)).toEqual({ fill: c.rest, ink: c.light });
    expect(timerColors(1, c)).toEqual({ fill: c.due, ink: c.dark });
    expect(timerColors(0, c)).toEqual({ fill: c.done, ink: c.light });
  });
  it('is readable at every moment', () => {
    for (let s = 0; s <= 61; s += 1) {
      const { fill, ink } = timerColors(s * 1000, c);
      // Where the text switches, no choice of the two does better than about 3.9.
      expect(contrast(fill, ink)).toBeGreaterThan(3.8);
    }
  });
});

it('says when a wait ends: a time today, else only the day', () => {
  // A Thursday evening.
  const at = (day: number, hour = 9) => new Date(2026, 11, day, hour).getTime();
  const says = [at(24, 20), at(25), at(27), at(30), at(31), at(34)];
  expect(says.map((t) => untilWhen(t, at(24, 18)).replace(/\s/g, ' '))).toEqual([
    ...['8:00 PM', 'tomorrow', 'Sunday', 'Wednesday', '12/31', '1/3'],
  ]);
  expect(says.map((t) => nextWhen(t, at(24, 18)).replace(/\s/g, ' '))).toEqual([
    ...['at 8:00 PM', 'tomorrow', 'on Sunday', 'on Wednesday', 'on 12/31', 'on 1/3'],
  ]);
});
