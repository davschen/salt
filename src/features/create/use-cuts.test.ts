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
