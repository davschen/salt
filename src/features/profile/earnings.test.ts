import type { Creator } from '@/data';

import { earningsThisMonth } from './earnings';

const creator = (feePercent: number, feeUntil: string | null) =>
  ({ feePercent, feeUntil }) as unknown as Creator;
const paying = [
  { plan: 'month' as const, cents: 500, people: 2 },
  // Joined before the price went up.
  { plan: 'month' as const, cents: 300, people: 1 },
  { plan: 'year' as const, cents: 4000, people: 1 },
];

it('adds up what reaches you: each at their own price, after both fees, a year over its months', () => {
  // $4.02 twice, $2.29, and $34.26 a year.
  expect(earningsThisMonth(creator(10, null), { paying }, '2026-12-25')).toBeCloseTo(13.185);
  // Founding: only the card fees.
  expect(earningsThisMonth(creator(0, '2027-12-31'), { paying }, '2026-12-25')).toBeCloseTo(
    14.82,
    1,
  );
  expect(earningsThisMonth(creator(10, null), undefined)).toBe(0);
});
