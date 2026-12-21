import { trialDaysFor } from './pricing';

describe('trialDaysFor', () => {
  it("gives a new fan the creator's trial", () => {
    expect(trialDaysFor(7, false)).toBe(7);
    expect(trialDaysFor(14, false)).toBe(14);
  });

  it('gives no trial when the creator offers none', () => {
    expect(trialDaysFor(0, false)).toBe(0);
  });

  it('gives no second trial to a fan who subscribed before', () => {
    expect(trialDaysFor(7, true)).toBe(0);
  });

  it('ignores lengths the creator can’t choose', () => {
    expect(trialDaysFor(30, false)).toBe(0);
  });
});
