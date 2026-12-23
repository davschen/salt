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

/**
 * "45", "45 min", "1h 30", "1:30", "2 days", "1.5 hours" → seconds (a bare number is minutes);
 * "none" and "0" are 0; null when it isn't a time, or it's over 7 days.
 */
export function parseDuration(text: string): number | null {
  const s = text.trim().toLowerCase().replace(',', '.');
  if (/^(none|no|no wait|0)$/.test(s)) return 0;
  const clock = s.match(/^(\d+):(\d{2})$/);
  if (clock) return Number(clock[1]) * 3600 + Number(clock[2]) * 60;
  let seconds = 0;
  let last = 0;
  const rest = s.replace(/(\d*\.?\d+)\s*([a-z]*)\s*/g, (_, n: string, word: string) => {
    // "1h 30": minutes follow hours.
    const unit = /^d/.test(word) ? 86_400 : /^h/.test(word) ? 3600 : /^s/.test(word) ? 1 : 60;
    if (word && !/^(d|days?|h|hrs?|hours?|m|mins?|minutes?|s|secs?|seconds?)$/.test(word))
      return '?';
    seconds += Number(n) * unit;
    last = unit;
    return '';
  });
  if (rest.trim() || !last) return null;
  return seconds <= 7 * 86_400 ? Math.round(seconds) : null;
}

/** A step's timing in words: "Fold, rest 45 min, 4 times", "Bake, then wait 25 min". */
export function describeTiming({ verb, rounds }: Timing): string {
  if (!rounds.length) return verb;
  const waits = rounds.map((r) => r.wait);
  const last = waits[waits.length - 1];
  if (waits.length === 1) return last ? `${verb}, then wait ${duration(last)}` : verb;
  const between = waits[0];
  const parts = [verb];
  if (between) parts.push(`rest ${duration(between)}`);
  parts.push(`${waits.length} times`);
  if (last && last !== between) parts.push(`then ${duration(last)}`);
  return parts.join(', ');
}

/** What the captions didn't say about a step's waits, as a question; null when nothing. */
export function askWait({ verb, rounds }: Timing): string | null {
  const unknown = rounds.filter((r) => !r.wait).length;
  if (!unknown) return null;
  const did = verb.toLowerCase();
  if (rounds.length === 1) return `How long to wait after the ${did}?`;
  return unknown === 1 && !rounds[rounds.length - 1].wait
    ? `How long after the last ${did}?`
    : `How long after each ${did}?`;
}
