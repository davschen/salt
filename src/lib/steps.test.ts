/// <reference types="jest" />

import { chaptersOf, merge, moveCut, newStep, splitAt, wordsOf } from './steps';

const intro = newStep(0, { text: 'Soup' });
const boil = newStep(20, { text: 'Boil' });
const later = newStep(null, { text: 'Not placed yet' });
const starts = (steps: { start: number | null }[]) => steps.map((s) => s.start);

it('keeps the words when a cut moves', () => {
  const moved = [intro, { ...boil, start: 24.5 }];
  const [, step] = chaptersOf(moved, 60, true);
  expect(step).toMatchObject({ name: 'Step 1', start: 24.5, end: 60, key: boil.id });
  expect(wordsOf(moved)[step.key]).toBe('Boil');
});

it('leaves steps without a place out of the video', () => {
  expect(chaptersOf([intro, later, boil], 60, true)).toHaveLength(2);
});

it('splits in place, but never into slivers', () => {
  expect(starts(splitAt([intro, boil], 30, 60))).toEqual([0, 20, 30]);
  expect(starts(splitAt([intro, boil], 10, 60))).toEqual([0, 10, 20]);
  const same = [intro, boil];
  expect(splitAt(same, 20.5, 60)).toBe(same);
  expect(splitAt(same, 0.4, 60)).toBe(same);
});

it('gives the next written step its place before making a new one', () => {
  const steps = splitAt([intro, boil, later], 30, 60);
  expect(steps.map((s) => [s.id, s.start])).toEqual([
    [intro.id, 0],
    [boil.id, 20],
    [later.id, 30],
  ]);
});

it('moves a cut as far as its neighbours let it, and keeps its words', () => {
  const steps = [intro, { ...boil, check: true as const }, newStep(40)];
  const [, moved] = moveCut(steps, boil.id, 25, 60);
  expect(moved).toMatchObject({ start: 25, text: boil.text, touched: true, check: undefined });
  expect(moveCut(steps, boil.id, 90, 60)[1].start).toBeLessThan(40);
  expect(moveCut(steps, boil.id, -5, 60)[1].start).toBeGreaterThan(0);
  expect(moveCut(steps, intro.id, 5, 60)).toBe(steps);
});

describe('merging', () => {
  const line = (name: string) => ({ qty: null, unit: '', name });
  const a = newStep(10, { text: 'Mix.', ingredients: [line('flour')] });
  const b = newStep(20, { text: 'Knead.', ingredients: [line('oil')] });
  const all = { steps: [intro, a, b], intro: true, leftover: [] };

  it('joins words and ingredients in order, whichever of the two you started from', () => {
    for (const [from, into] of [
      [1, 2],
      [2, 1],
    ]) {
      const { steps } = merge(all, from, into);
      expect(steps).toHaveLength(2);
      expect(steps[1]).toMatchObject({ start: 10, text: 'Mix. Knead.', touched: true });
      expect(steps[1].ingredients.map((l) => l.name)).toEqual(['flour', 'oil']);
    }
  });

  it('makes a step part of the intro without losing its ingredients', () => {
    const { steps, leftover } = merge(all, 1, 0);
    expect(steps.map((s) => s.text)).toEqual([intro.text, 'Knead.']);
    expect(leftover).toEqual([line('flour')]);
  });

  it('gives an intro up to its first step', () => {
    const { steps, intro: still } = merge(all, 0, 1);
    expect(still).toBe(false);
    expect(steps[0]).toMatchObject({ start: 0, text: 'Mix.' });
  });

  it('only joins neighbours', () => {
    expect(merge(all, 0, 2)).toEqual(all);
  });
});
