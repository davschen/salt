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

it('unsplits any step but the first', () => {
  expect(unsplitAt([intro, boil], 1)).toEqual([intro]);
  expect(unsplitAt([intro, boil], 0)).toHaveLength(2);
});
