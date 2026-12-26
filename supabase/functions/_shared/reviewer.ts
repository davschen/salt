/** Whether this is Apple's reviewer at the door. Pure; tests in src/data/reviewer.test.ts. */
type Said = { email?: unknown; code?: unknown } | null;
const DAY = 86_400_000;

export function reviewer(
  set: { email?: string; code?: string; until?: string },
  given: Said,
  now: Date,
): 'shut' | 'other' | 'wrong' | 'right' {
  const { email, code, until } = set;
  if (!email || !code || !/^\d{6}$/.test(code) || !until || !/^\d{4}-\d\d-\d\d$/.test(until))
    return 'shut';
  const left = Date.parse(`${until}T23:59:59Z`) - now.getTime();
  if (!(left > 0 && left < 61 * DAY)) return 'shut';
  if (typeof given?.email !== 'string' || typeof given.code !== 'string') return 'other';
  if (given.email.trim().toLowerCase() !== email.trim().toLowerCase()) return 'other';
  return given.code.trim() === code ? 'right' : 'wrong';
}
