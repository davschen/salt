import { effectiveFee, foundingUntil, parsePrice, trialLead } from './pricing';

describe('parsePrice', () => {
  it('takes whole dollars from 1 to 100, with or without a $', () => {
    expect(parsePrice('1')).toBe(1);
    expect(parsePrice(' $12 ')).toBe(12);
    expect(parsePrice('100')).toBe(100);
  });

  it('refuses anything else', () => {
    for (const bad of ['', '0', '101', '4.99', '-5', 'five', '1e2']) {
      expect(parsePrice(bad)).toBeNull();
    }
  });
});

it('leads a plan note with the trial', () => {
  expect(trialLead(7)).toBe('7 days free, then ');
  expect(trialLead(0)).toBe('');
});

describe('effectiveFee', () => {
  const founding = { feePercent: 0, feeUntil: '2027-12-31' };
  it('is 0% for a founding creator through the last day, then 10%', () => {
    expect(effectiveFee(founding, '2027-12-31')).toBe(0);
    expect(effectiveFee(founding, '2028-01-01')).toBe(10);
    expect(foundingUntil(founding, '2027-06-01')).toBe('2027-12-31');
    expect(foundingUntil(founding, '2028-01-01')).toBeNull();
  });

  it('is 10% for everyone else', () => {
    expect(effectiveFee({ feePercent: 10, feeUntil: null }, '2027-06-01')).toBe(10);
    expect(effectiveFee(undefined, '2027-06-01')).toBe(10);
    expect(foundingUntil(undefined, '2027-06-01')).toBeNull();
  });
});
