import { effectiveFee, trialDaysFor } from './pricing';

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

describe('effectiveFee', () => {
  it('is 0% for a founding creator up to and including the last day', () => {
    expect(effectiveFee(0, '2027-12-31', '2027-06-01')).toBe(0);
    expect(effectiveFee(0, '2027-12-31', '2027-12-31')).toBe(0);
  });

  it('is 10% from the day after', () => {
    expect(effectiveFee(0, '2027-12-31', '2028-01-01')).toBe(10);
  });

  it('is 10% for everyone else', () => {
    expect(effectiveFee(10, null, '2027-06-01')).toBe(10);
    expect(effectiveFee(0, null, '2027-06-01')).toBe(10);
  });
});
