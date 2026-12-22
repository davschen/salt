import type { Chapter, Timing } from '@/data';

/** How many times a step is done: once, or once per round (four folds). */
export const repeats = (t: Timing) => Math.max(1, t.rounds.length);

/**
 * The whole recipe's time in seconds, from the first step to the last wait: steps that don't
 * need each other overlap, as far as one pair of hands allows. Null when no step has timing.
 */
export function totalTime(chapters: Chapter[]): number | null {
  const ends: number[] = [];
  let hands = 0;
  let any = false;
  chapters.forEach(({ timing }, i) => {
    if (!timing) {
      ends[i] = 0;
      return;
    }
    any = true;
    const work = timing.handsOn * repeats(timing);
    const start = Math.max(0, ...timing.needs.map((n) => ends[n] ?? 0));
    hands += work;
    ends[i] = start + work + timing.rounds.reduce((sum, r) => sum + r.wait, 0);
  });
  return any ? Math.max(hands, ...ends) : null;
}

/** "45 min", "1 h", "1 h 5 min", "3 days", "2 days 18 h". Rounds to the minute. */
export function duration(seconds: number): string {
  const min = Math.max(1, Math.round(seconds / 60));
  const days = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  // Next to days, minutes are noise.
  const parts = [
    days && `${days} ${days === 1 ? 'day' : 'days'}`,
    h && `${h} h`,
    !days && m && `${m} min`,
  ];
  return parts.filter(Boolean).join(' ');
}
