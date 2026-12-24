import type { Chapter, Recipe } from '@/data';
import { SAMPLE_RECIPES } from '@/data/sample';

import { planFor } from './cook-plan';
import type { Cooking } from './cooks';
import { countOf } from './repeats';
import { stretchesOf, stretchName, timelineOf, waitOf, type Stretch } from './stretches';
import { doneLine } from './timers';

const MIN = 60;
const HOUR = 60 * MIN;
const step = (verb: string, handsOn = 0, waits: number[] = [], text = ''): Chapter => ({
  ...{ start: 0, text, ingredients: [] },
  timing: { verb, label: 'Dough', handsOn, rounds: waits.map((wait) => ({ wait })), needs: [] },
});
/** One after the other, ready on Saturday evening the 26th: what each stretch is called, and its steps. */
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
const says = (all: Stretch[]) => all.map((s) => s.words);
const numbers = (s: Stretch) => s.steps?.map((n) => n.number);
const clear = (s?: string) => s?.replace(/\u202f/g, ' ');

it('tells a plan as cooking, rest and cooking', () => {
  const all = told(
    step('Mix', 10 * MIN),
    step('Chill', 0, [12 * HOUR]),
    step('Roast', 5 * MIN, [15 * MIN, HOUR], 'Roast at 200°C for 15 minutes, then an hour'),
  );
  // Twelve hours can be ten: that keeps it out of the night. The step that's only a rest goes with the mixing.
  expect(says(all)).toEqual(['Mix', 'Rest about 10 h', 'Roast for 1 h 15 min']);
  expect(all.map(numbers)).toEqual([[1, 2], undefined, [3]]);
});

it('knows what cooks from what rests, as salt read them from real recipes', () => {
  // Kneading is all work; what's balled three hours before baking rests.
  const all = told(
    step('Knead', 0, [6 * MIN], 'Knead the dough for 5-7 minutes'),
    step('Ball', 5 * MIN, [3 * HOUR], 'Ball it 3 hours before baking it'),
    step('Bake', 5 * MIN, [10 * MIN]),
  );
  expect(says(all)).toEqual(['Knead and ball', 'Rest 3 h', 'Bake for 10 min']);
  const put = (text: string) => told(step('Put', 5 * MIN, [3 * HOUR], text)).map(numbers);
  expect(put('Put it in the oven to bake')).toEqual([[1]]);
  expect(put('Put it in the fridge')).toEqual([[1], undefined]);
});

it('knows when a wait before serving is a rest', () => {
  // Cooling for a moment isn't; for an hour it is.
  expect(told(step('Bake', 0, [2 * HOUR]), step('Cool', 0, [15 * MIN]))).toHaveLength(1);
  expect(told(step('Bake', 0, [2 * HOUR]), step('Cool', 0, [HOUR]))).toHaveLength(2);
});

it('says how long the recipe has it on the heat, never a guess, and step numbers only without a verb', () => {
  const chop = step('Chop', 10 * MIN);
  const roast = step('Roast', 5 * MIN, [15 * MIN, 2 * HOUR]);
  expect(says(told(chop, roast))[0]).toBe('Roast for 2 h 15 min');
  const guess = { ...step('Bake', MIN), timing: { ...step('Bake', MIN).timing!, about: 2 * HOUR } };
  expect(says(told(chop, guess))[0]).toBe('Chop and bake');
  expect(says(told(step('Rest', 5 * MIN, [3 * HOUR])))[0]).toBe('Step 1');
});

/** As salt read a real dough: two steps that stretch and fold, and rests with something small to do. */
const DOUGH = [
  step('Mix', 4 * MIN),
  step('Knead', 6 * MIN, [5 * MIN]),
  step('Rest', 30, [30 * MIN]),
  step('Fold', 4 * MIN),
  step('Fold', 4 * MIN, [], 'Repeat one more time'),
  step('Rest', 30, [20 * HOUR]),
  step('Rest', 2 * MIN, [3 * HOUR]),
].map((s, i): Chapter => {
  const does = ['Mix', 'Knead', 'Cover', 'Stretch and fold', 'Stretch and fold', 'Cover', 'Shape'][
    i
  ];
  return { ...s, timing: { ...s.timing!, does, needs: i ? [i - 1] : [] } };
});
const dough = { intro: false, chapters: DOUGH };
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();

describe('what’s done again', () => {
  it('is always said, each time with its own step', () => {
    const all = stretchesOf(dough, planFor(dough, undefined, at(21, 19), { ready: at(26, 19) })!);
    expect(says(all)).toEqual([
      ...['Mix and knead', 'Rest 30 min', 'Stretch and fold twice'],
      ...['Rest about 20 h', 'Shape', 'Rest 3 h'],
    ]);
    expect(all.map((s) => Boolean(s.between))).toEqual([false, false, false, true, false, false]);
    expect(all.map((s) => Boolean(s.part))).toEqual([true, false, false, false, false, false]);
    expect(all[0].start).toBe(at(25, 19, 30));
    expect(all[2].times).toMatchObject([
      { name: 'First time', start: at(25, 20, 15), step: { number: 4 } },
      { name: 'Second time', follows: true, step: { number: 5 } },
    ]);
    expect(numbers(all[2])).toEqual([6]);
  });

  it('says it before what takes longer, and leaves short waits in the name', () => {
    const fold = step('Fold', MIN);
    expect(says(told(step('Mix', 20 * MIN), fold, fold, step('Rest', 0, [3 * HOUR])))[0]).toBe(
      'Mix and fold twice',
    );
    const flip = told(step('Flip', MIN, [3 * MIN, 3 * MIN, 0]), step('Rest', 0, [3 * HOUR]))[0];
    expect([flip.words, flip.times]).toEqual(['Flip 3 times', undefined]);
  });

  it('isn’t the same thing when something else comes between, or it’s another food', () => {
    const mix = (label: string) => {
      const s = step('Mix', 5 * MIN);
      return { ...s, timing: { ...s.timing!, label } };
    };
    const end = step('Rest', 0, [3 * HOUR]);
    expect(says(told(mix('Dough'), mix('Sauce'), end))[0]).toBe('Mix');
    expect(says(told(mix('Dough'), step('Knead', 5 * MIN), mix('Dough'), end))[0]).toBe(
      'Mix and knead',
    );
  });

  it('counts across steps', () => {
    expect(countOf(DOUGH, 0, { step: 4, round: 0 })).toBe('Stretch and fold 2 of 2');
    expect(countOf(DOUGH, 0, { step: 0, round: 0 })).toBeNull();
  });
});

const cook = (more: Partial<Cooking>): Cooking => ({
  ...{ step: null, rounds: {}, serves: 4, finished: [], timers: [], at: 0, readyAt: null },
  ...more,
});
const timer = (step: number, round: number, minutes: number, endsAt: number) => ({
  ...{ id: `${step}-${round}`, step, round, label: 'Dough', total: minutes * 60_000, endsAt },
  notice: { title: '', body: '' },
});

describe('while you cook', () => {
  const resting = cook({
    ...{
      step: 2,
      finished: [0, 1],
      readyAt: at(26, 19),
      timers: [timer(2, 0, 30, at(25, 20, 15))],
    },
    times: {
      '0-0': { over: at(25, 19, 36) },
      '1-0': { over: at(25, 19, 44) },
      '2-0': { worked: at(25, 19, 45) },
    },
  });
  const now = at(25, 19, 50);
  const plan = planFor(dough, resting, now);

  it('knows what’s done and when, and the one place you are', () => {
    const all = timelineOf(dough, plan, resting);
    expect(all.map((s) => s.state)).toEqual(['done', 'now', 'next', 'next', 'next', 'next']);
    expect(all[0]).toMatchObject({ words: 'Mix and knead', doneAt: at(25, 19, 45) });
    expect(all[1]).toMatchObject({ words: 'Rest 30 min', here: true, timer: { id: '2-0' } });
    expect(all.filter((s) => s.here || s.steps?.some((n) => n.here))).toHaveLength(1);
    // Before you start its wait you're at the step.
    const before = timelineOf(dough, plan, { ...resting, timers: [] });
    expect(before[0]).toMatchObject({ state: 'now', here: true });
    expect(before[0].steps?.[2]).toMatchObject({ number: 3, here: true, state: 'now' });
  });

  it('says what a wait is for in the schedule’s words', () => {
    const wait = waitOf(dough, plan, resting, now, 2)!;
    expect([wait.start, wait.then].map(clear)).toEqual([
      'Rest until 8:15 PM',
      'Stretch and fold at 8:15 PM',
    ]);
    expect(wait.next).toBe(3);
    // Half an hour that nobody has a plan for.
    expect(waitOf(dough, null, undefined, now, 2)).toMatchObject({
      ...{ start: 'Start 30 min', then: 'Then stretch and fold' },
    });
    expect(waitOf(dough, plan, resting, now, 0)).toBeNull();
  });

  it('lets a long rest end when the schedule goes on, and asks before cutting it short', () => {
    const late = cook({ step: 5, finished: [0, 1, 2, 3, 4], readyAt: at(26, 19) });
    const evening = at(25, 20, 30);
    const wait = waitOf(dough, planFor(dough, late, evening), late, evening, 5)!;
    expect(wait.until).toBe(at(26, 15, 45));
    expect([wait.start, wait.then, wait.needs].map(clear)).toEqual([
      'Rest until tomorrow at 3:45 PM',
      'Shape tomorrow at 3:45 PM',
      'It needs until tomorrow at 3:45 PM',
    ]);
  });

  it('puts the timer of a fold at the rest after that one', () => {
    const recipe = SAMPLE_RECIPES.find((r) => r.id === 'r-focaccia') as Recipe;
    const folding = cook({
      ...{ step: 2, finished: [1], rounds: { 1: 1, 2: 1 }, readyAt: at(25, 19) },
      timers: [timer(2, 1, 45, at(25, 14, 40))],
      times: { '2-0': { worked: at(25, 13, 6) }, '2-1': { worked: at(25, 13, 55) } },
    });
    const clock = at(25, 14, 10);
    const all = timelineOf(recipe, planFor(recipe, folding, clock), folding);
    const folds = all.find((s) => s.times)!;
    expect(folds).toMatchObject({ words: 'Fold 4 times', state: 'now' });
    expect(folds.times).toMatchObject([
      {
        name: 'First fold',
        state: 'done',
        doneAt: at(25, 13, 6),
        rest: { words: 'Rested 45 min' },
      },
      { name: 'Second fold', state: 'done', rest: { here: true, timer: { id: '2-1' } } },
      { name: 'Third fold', state: 'next', start: at(25, 14, 40) },
      { name: 'Fourth fold', state: 'next', start: at(25, 15, 30) },
    ]);
    expect(all.filter((s) => s.here)).toEqual([]);
    expect(stretchName(all, 2)).toBe('Fold 4 times');
    expect(clear(waitOf(recipe, planFor(recipe, folding, clock), folding, clock, 2)?.then)).toBe(
      'Third fold at 2:40 PM',
    );
  });
});

it('is one stretch without rests, with no name for the top of a step', () => {
  const recipe = { intro: false, chapters: [step('Boil', 0, [10 * MIN]), step('Toss', 2 * MIN)] };
  const all = timelineOf(recipe, null, cook({ step: 1, finished: [0] }));
  expect(all).toHaveLength(1);
  expect(all[0].steps?.map((s) => s.state)).toEqual(['done', 'now']);
  expect(stretchName(all, 1)).toBeNull();
});

it('says what it’s time for when a timer rings', () => {
  const line = (step: number) => doneLine({ step, round: 0, label: 'Dough' }, DOUGH, 0);
  expect([2, 5, 6].map(line)).toEqual([
    ...['Time to stretch and fold', 'Time to shape', 'Dough’s done'],
  ]);
});

it('keeps equal waits equal, on every day it’s planned for', () => {
  const recipe = SAMPLE_RECIPES.find((r) => r.id === 'r-focaccia') as Recipe;
  const plan = planFor(recipe, undefined, at(21, 9), { ready: at(26, 19) })!;
  const starts = stretchesOf(recipe, plan)
    .find((s) => s.times)!
    .times!.map((t) => t.start!);
  expect(starts.slice(1).map((s, i) => (s - starts[i]) / 60_000)).toEqual([50, 50, 50]);
  expect(starts[0]).toBe(at(26, 13));
});
