import { canWatch, linkedUntil } from './me';
import { SAMPLE_RECIPES } from './sample';

const paid = SAMPLE_RECIPES.find((r) => r.access === 'paid')!;
const fan = { id: 'fan', subscriptions: [] as string[] };
const now = Date.parse('2027-01-01T00:00:00Z');

describe('Substack bridge access', () => {
  it("opens a creator's paid recipes to a linked fan until the bridge ends", () => {
    const linked = { [paid.creator.id]: '2027-03-21T00:00:00Z' };
    expect(canWatch(paid, { ...fan, linked }, now)).toBe(true);
    expect(linkedUntil({ linked }, paid.creator.id, now)).toBe('2027-03-21T00:00:00Z');
  });

  it('closes them once it has ended', () => {
    const linked = { [paid.creator.id]: '2026-12-31T00:00:00Z' };
    expect(canWatch(paid, { ...fan, linked }, now)).toBe(false);
    expect(linkedUntil({ linked }, paid.creator.id, now)).toBeNull();
  });

  it('opens nothing for a fan who is not on the list, or is linked to another creator', () => {
    expect(canWatch(paid, fan, now)).toBe(false);
    expect(
      canWatch(paid, { ...fan, linked: { 'someone-else': '2027-03-21T00:00:00Z' } }, now),
    ).toBe(false);
  });
});

it('locks for who never paid once the free trial is over, not for who did', () => {
  const me = { ...fan, subscriptions: [paid.creator.id] };
  expect(canWatch(paid, me, now)).toBe(true);
  expect(canWatch(paid, { ...me, unpaid: [paid.creator.id] }, now)).toBe(false);
});
