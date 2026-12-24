/// <reference types="jest" />
import { apart, coverQuestion, readCover, spread } from '../../supabase/functions/_shared/cover';

it('numbers the pictures from 1 and reads which were picked, the best first', () => {
  expect(coverQuestion(['a', 'b']).parts).toEqual([
    ...['1:', { jpeg: 'a' }, '2:', { jpeg: 'b' }],
    expect.stringContaining('the 2 best'),
  ]);
  expect(readCover('{"best":[3,1,3,9,0,"2"]}', 4)).toEqual([2, 0, 1]);
  expect(readCover('{"best":2}', 4)).toEqual([1]);
  expect(readCover('the second', 4)).toEqual([]);
});

it('spreads what it takes over the whole video', () => {
  const all = Array.from({ length: 60 }, (_, i) => i);
  expect(spread(all, 4)).toEqual([7, 22, 37, 52]);
  expect(spread([1, 2], 4)).toEqual([1, 2]);
});

it('keeps the best four that are two seconds apart', () => {
  expect(apart([10, 11, 30.004, 8.5, 5, 50, 60])).toEqual([10, 30, 5, 50]);
  expect(apart([])).toEqual([]);
});
