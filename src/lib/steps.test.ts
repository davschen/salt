/// <reference types="jest" />

import { chaptersOf, newStep, splitAt, unsplitAt, wordsOf } from './steps';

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
  const steps = splitAt([intro, later, boil], 30, 60);
  expect(starts(steps)).toEqual([0, null, 20, 30]);
  expect(starts(splitAt([intro, boil], 10, 60))).toEqual([0, 10, 20]);
  const same = [intro, boil];
  expect(splitAt(same, 20.5, 60)).toBe(same);
  expect(splitAt(same, 0.4, 60)).toBe(same);
});

it('unsplits any step but the first', () => {
  expect(unsplitAt([intro, boil], 1)).toEqual([intro]);
  expect(unsplitAt([intro, boil], 0)).toHaveLength(2);
});
