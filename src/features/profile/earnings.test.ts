import type { Creator } from '@/data';

import { earningsThisMonth } from './earnings';

const creator = (feePercent: number, feeUntil: string | null) =>
  ({ feePercent, feeUntil }) as unknown as Creator;
const paying = [
  { cents: 500, people: 2 },
  // Joined before the price went up.
  { cents: 300, people: 1 },
];

it('adds up what reaches you: each at their own price', () => {
  // $4.02 twice, $2.29.
  expect(earningsThisMonth(creator(10, null), { paying }, '2026-12-25')).toBeCloseTo(10.33);
  // Founding: only the card fees.
  expect(earningsThisMonth(creator(0, '2027-12-31'), { paying }, '2026-12-25')).toBeCloseTo(
    11.63,
    1,
  );
  expect(earningsThisMonth(creator(10, null), undefined)).toBe(0);
});
