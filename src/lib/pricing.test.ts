import { parsePrice, trialLead } from './pricing';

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
