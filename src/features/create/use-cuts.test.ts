import * as split from '../../../supabase/functions/_shared/split-video';
import { exactly } from '../../../supabase/functions/_shared/tighten';
import { roomy, stuckOn } from './use-cuts';

describe('the bar and the cuts', () => {
  it('goes onto a cut when close, stays while the finger moves a little, then comes free', () => {
    // 20 points a second.
    expect(stuckOn(9, null, [10], 20)).toBeNull();
    expect(stuckOn(9.6, null, [10], 20)).toBe(10);
    expect(stuckOn(10.7, 10, [10], 20)).toBe(10);
    expect(stuckOn(10.9, 10, [10], 20)).toBeNull();
  });

  it('sticks to one of two that are very close together', () => {
    expect(roomy([10, 10.5, 14], 20)).toEqual([10, 14]);
    expect(roomy([10, 10.5, 14], 100)).toEqual([10, 10.5, 14]);
  });
});

it('finds every cut to about a frame, in four looks however many there are', async () => {
  // The shot changes at 3.4 and 6.72: a picture's shot is all that tells it apart.
  const shot = (time: number) => (time < 3.4 ? 0 : time < 6.72 ? 1 : 2);
  const picture = (time: number) => ({ time, jpeg: String(shot(time)) });
  jest.spyOn(split, 'tinyOf').mockImplementation((f) => f.jpeg as never);
  jest.spyOn(split, 'difference').mockImplementation((a, b) => ((a as never) === b ? 0 : 1));
  jest.spyOn(split, 'hardCuts').mockReturnValue([3.5, 6.5]);
  const look = jest.fn(async (times: number[]) => times.map(picture));
  const [one, two] = await exactly([0, 1, 2, 3, 4, 5, 6, 7, 8].map(picture), look);
  expect(one).toBeCloseTo(3.44, 1);
  expect(two).toBeCloseTo(6.75, 1);
  expect(look).toHaveBeenCalledTimes(4);
  jest.restoreAllMocks();
});
