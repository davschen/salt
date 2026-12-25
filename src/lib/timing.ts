import type { Chapter, Timing } from '@/data';

/** What a wait until the next day counts as where a number is needed. */
export const NIGHT = 12 * 3600;

/** How many times a step is done: once, or once per round (four folds). */
export const repeats = (t: Timing) => Math.max(1, t.rounds.length);

export type Wait = Timing['rounds'][number];
type Steps = (Pick<Chapter, 'timing'> & { text?: string })[];

/** These go on by themselves: nobody does them. */
const RESTS =
  /^(rest|rise|proof|prove|chill|freeze|refrigerate|soak|marinate|dry|cool|sit|set|ferment|warm)$/i;
/** What you do in a step, in one verb, if we know. */
export const doingOf = ({ timing }: Steps[number]) =>
  [timing?.does, timing?.verb].find((verb) => verb && !RESTS.test(verb));

/** A step that puts something away to rest, and hardly more: "Cover it and leave it for half an hour". */
export const isRest = ({ timing }: Steps[number]) =>
  Boolean(timing && RESTS.test(timing.verb) && timing.handsOn <= 60);

/** On the heat, or in your hands for all of it (kneading). */
const HEAT =
  /\b(bak|roast|simmer|boil|fry|fried|brais|steam|grill|toast|sear|cook|poach|reduc|broil|saut|stew|confit|render|blanch|caramel|sous|(pre-?)?heat|microwav|smok|brown|scald|melt|air.?fr|crisp|knead|whip|whisk|beat|stir|churn)/i;
/** That's you, not the stove; or only the oven, with nothing in it yet. */
const NOT_COOKING = /\b(knead|whip|whisk|beat|stir|churn|(pre-?)?heat)/i;
/** These only say where it goes: the step's words say what happens there. */
const PLACED = /^(put|place|set|leave|transfer|slide|cover|return)\b/i;
const COLD =
  /\b(rest|rise|rising|proof|prov|chill|marinat|soak|dry|cool|freez|sit|fridge|refrigerat|overnight)/i;
/** Whether something is on the heat during a step's waits. When it isn't clear, it rests. */
export const cooks = ({ timing, text = '' }: Steps[number]) => {
  const verb = timing?.verb ?? '';
  return PLACED.test(verb) ? HEAT.test(text) && !COLD.test(text) : HEAT.test(verb);
};

/** The same, and it's food that's on it. */
export const onHeat = (chapter: Steps[number]) =>
  cooks(chapter) && !NOT_COOKING.test(chapter.timing?.verb ?? '');

/** How long to plan for what nobody gives a time for: our guess and a quarter, so it's early rather than late. */
export const guessed = (timing: Timing | null | undefined) => (timing?.about ?? 0) * 1.25;

/**
 * The earlier steps each one waits for. What the timing says can be wrong, so two things hold whatever it
 * says: a night's rest holds up everything after it, and a rest that no step asks for holds up the next.
 */
export function needsOf(chapters: Steps, first = 0): number[][] {
  const all = chapters.map(({ timing }, i) =>
    (timing?.needs ?? chapters.map((_, n) => n)).filter((n) => n >= first && n < i),
  );
  chapters.forEach((chapter, i) => {
    const rest = chapter.timing?.rounds.at(-1);
    if (i < first || !rest?.wait) return;
    const asked = all.some((needs) => needs.includes(i));
    const held = rest.overnight
      ? all.slice(i + 1)
      : asked || cooks(chapter)
        ? []
        : all.slice(i + 1, i + 2);
    for (const needs of held) if (!needs.includes(i)) needs.push(i);
  });
  return all;
}

/** A rest this long needn't be exact: a night, or this many seconds. */
const LONG_REST = 6 * 3600;
/** How far it goes either way when the recipe gives no range. */
const GIVES = 0.2;
/** Whether what's before a wait can move by itself: it's a long rest, not something on the heat. */
export const isLoose = (chapter: Steps[number], { wait, overnight }: Wait) =>
  Boolean(overnight) || (wait >= LONG_REST && !cooks(chapter));

/** How short and how long a wait can be: the recipe's own range, or what a long rest gives. */
export function rangeOf(chapter: Steps[number], of: Wait) {
  const give = isLoose(chapter, of) && !of.min && !of.max ? of.wait * GIVES : 0;
  return { min: of.min ?? of.wait - give, max: of.max ?? of.wait + give };
}

/** One bit of work and the wait after it, in seconds, until the next bit starts. */
export type Block = {
  step: number;
  round: number;
  hands: number;
  /** As it should be, and how short and long it can be. */
  wait: number;
  min: number;
  max: number;
  overnight?: true;
  /** A rest that can stretch: what's before it moves by itself. */
  loose: boolean;
};

/**
 * A recipe as one row of work and waits, in its video's order: nobody jumps ahead or back. Work that
 * doesn't need the wait before it goes into that wait, at its end. `left`: which repeats of which steps
 * are still to do (all of them).
 */
export function rowOf(
  chapters: Steps,
  first = 0,
  left: (step: number, round: number) => boolean = () => true,
): Block[] {
  const needs = needsOf(chapters, first);
  const row = chapters.flatMap((chapter, step) => {
    if (step < first) return [];
    const { timing } = chapter;
    const rounds: Wait[] = timing?.rounds.length ? timing.rounds : [{ wait: guessed(timing) }];
    return rounds.flatMap((of, round) => {
      if (!left(step, round)) return [];
      const { wait, overnight } = of;
      const loose = isLoose(chapter, of);
      const hands = timing?.handsOn ?? 0;
      return [{ step, round, hands, wait, ...rangeOf(chapter, of), overnight, loose }];
    });
  });
  // From each one's start to the end: as it should be, at its shortest and at its longest.
  const [ideal, least, most] = [0, 0, 0].map(() => Array<number>(row.length + 1).fill(0));
  for (let i = row.length - 1; i >= 0; i -= 1) {
    const b = row[i];
    // What the wait is for: the step's next repeat, or the first step that needs it. None: serving.
    const found = row.findIndex(
      (o, n) => n > i && (o.step === b.step || needs[o.step].includes(b.step)),
    );
    const until = found < 0 ? row.length : found;
    // Some of it goes by while you do what's in between.
    const min = Math.max(0, b.min - (least[i + 1] - least[until]));
    const wait = Math.max(min, b.wait - (ideal[i + 1] - ideal[until]));
    const max = Math.max(wait, b.max - (most[i + 1] - most[until]));
    Object.assign(b, { min, wait, max });
    ideal[i] = b.hands + wait + ideal[i + 1];
    least[i] = b.hands + min + least[i + 1];
    most[i] = b.hands + max + most[i + 1];
  }
  return row;
}

/**
 * The whole recipe's time in seconds, from the first step to the last wait (a night counts as 12 hours).
 * Null when no step has timing.
 */
export const totalTime = (chapters: Chapter[]): number | null =>
  chapters.some((c) => c.timing)
    ? rowOf(chapters).reduce((sum, b) => sum + b.hands + b.wait, 0)
    : null;

/** How long a recipe takes, in words: "45 min", "About 1h 10m, plus overnight". */
export function howLong(chapters: Chapter[]): string | null {
  const total = totalTime(chapters);
  if (!total) return null;
  const nights = chapters.flatMap((c) => c.timing?.rounds.filter((r) => r.overnight) ?? []);
  const awake = total - nights.reduce((sum, r) => sum + r.wait, 0);
  const guessed = chapters.some((c) => c.timing?.about);
  const long = guessed ? `about ${duration(Math.round(awake / 300) * 300)}` : duration(awake);
  const plus = nights.length > 1 ? `, plus ${nights.length} nights` : ', plus overnight';
  return `${long}${nights.length ? plus : ''}`;
}

/** "45 min", "1h", "1h 5m", "3 days", "2 days 18h" (owner, 2026-12-24). Rounds to the minute. */
export function duration(seconds: number): string {
  const min = Math.max(1, Math.round(seconds / 60));
  const days = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  // Next to days, minutes are noise.
  const parts = [
    days && `${days} ${days === 1 ? 'day' : 'days'}`,
    h && `${h}h`,
    !days && m && (h ? `${m}m` : `${m} min`),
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

/** What someone typed as a wait: a time, "overnight", or nothing at all. */
export function parseWait(text: string): Wait | null {
  if (/^over ?night$/i.test(text.trim())) return { wait: NIGHT, overnight: true };
  const wait = text.trim() ? parseDuration(text) : 0;
  return wait === null ? null : { wait };
}

/** A wait in words: "30 min", "overnight". */
export const waitWords = (r: Wait) => (r.overnight ? 'overnight' : duration(r.wait));

/**
 * Whether a step is the same thing done again ("Fold every 45 min, 4 times", perhaps with another
 * wait after the last), and not waits that differ, one after the other ("Roast 15 min, then 1h").
 */
export function comesBack({ rounds }: Timing): boolean {
  const waits = rounds.map((r) => r.wait);
  const last = waits.pop();
  return (
    waits.length > 0 &&
    waits.every((w) => w === waits[0]) &&
    (waits.length > 1 || !waits[0] || !last || last === waits[0])
  );
}

/** A step's timing in words: what goes on, and for how long. "Rise 30 min". */
export function describeTiming(timing: Timing): string {
  const { verb, rounds } = timing;
  if (!comesBack(timing)) {
    const each = rounds.filter((r) => r.wait).map(waitWords);
    return each.length ? `${verb} ${each.join(', then ')}` : verb;
  }
  const [between] = rounds;
  const last = rounds[rounds.length - 1];
  const often = `${rounds.length} times`;
  const again = between.wait ? `${verb} every ${waitWords(between)}, ${often}` : `${verb} ${often}`;
  return last.wait && last.wait !== between.wait ? `${again}, then ${waitWords(last)}` : again;
}
