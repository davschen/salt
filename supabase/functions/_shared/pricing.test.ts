import { applicationFee, creatorGets, effectiveFee, trialDaysFor } from './pricing';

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

describe('applicationFee', () => {
  it('is salt’s fee and what Stripe takes, worked out for each price', () => {
    expect(applicationFee(10, 500)).toBe(19.6);
    expect(applicationFee(0, 500)).toBe(9.6);
    expect(applicationFee(10, 1000)).toBe(16.6);
    // A year at $5 a month, rounded up.
    expect(applicationFee(10, 4000)).toBe(14.35);
    expect(applicationFee(10, 700)).toBe(17.89);
  });

  it('leaves salt its whole fee after Stripe’s, at every price a creator can set', () => {
    for (let dollars = 1; dollars <= 100; dollars++)
      for (const cents of [dollars * 100, dollars * 800])
        for (const fee of [0, 10]) {
          const stripes = Math.round(cents * 0.029 + 30) + Math.round(cents * 0.007);
          const kept = cents - creatorGets(fee, cents) - stripes;
          expect(kept).toBeGreaterThanOrEqual((cents * fee) / 100 - 1);
          expect(kept).toBeLessThanOrEqual((cents * fee) / 100 + 2 + cents / 10_000);
        }
  });

  it('says what reaches the creator', () => {
    expect(creatorGets(10, 500)).toBe(402);
    expect(creatorGets(0, 500)).toBe(452);
    expect(creatorGets(10, 100)).toBe(56);
  });
});
