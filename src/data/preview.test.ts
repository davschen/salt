/// <reference types="jest" />
import { stillsAt, streamParams } from '../../supabase/functions/_shared/preview';

const chapters = [
  { position: 1, start: 10 },
  { position: 0, start: 0 },
];

it('gives a locked recipe the first seconds of its video, and only the intro’s still', () => {
  expect(streamParams(true, 60)).toBeUndefined();
  expect(streamParams(false, 60)).toEqual({ asset_end_time: '10' });
  expect(streamParams(false, 12)).toEqual({ asset_end_time: '6' });
  const recipe = { duration: 30, chapters };
  expect(stillsAt(true, { ...recipe, intro: false })).toEqual([
    [0, 5],
    [1, 20],
  ]);
  expect(stillsAt(false, { ...recipe, intro: true })).toEqual([[0, 5]]);
  expect(stillsAt(false, { ...recipe, intro: false })).toEqual([]);
});
