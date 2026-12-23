import type { Ingredient, Timing } from '@/data';

import { addMark, chapters, MIN_CHAPTER, type Chapter } from './chapters';

/**
 * An ingredient in the making. `counted`: no unit on purpose ("2 eggs"). `guess`: Salt estimated
 * the amount; changing the row, or just returning on it, makes it yours.
 */
export type StepLine = Ingredient & { counted?: true; guess?: true };

/** A step's timing: read from its words, or `mine` once you've changed it. */
export type StepTiming = {
  timing: Timing | null;
  mine?: true;
  /** As it was posted: it stays until the step's words change. */
  posted?: true;
};

/**
 * A step of a recipe being made (the intro is one too). Everything about it goes by its id, so
 * moving its cut never loses its words.
 */
export type Step = {
  id: string;
  /** Where it starts in the video, in seconds. Null: written, but not placed yet. */
  start: number | null;
  text: string;
  ingredients: StepLine[];
  timing: StepTiming | null;
  /** You changed it yourself, so Salt leaves it alone. */
  touched: boolean;
  /** Its words are what you typed here, which Salt never rewrites. */
  typed?: true;
  /** Where it starts is Salt's best guess. */
  check?: true;
  /** You say another amount in the video than you wrote, for the ingredient at `line`. */
  says?: { line: number; qty: number; unit: string };
};

let made = 0;
/** Unlike any other, also after the app restarts with saved ones. */
const newId = () => `${Date.now().toString(36)}-${(made += 1)}`;

export const newStep = (start: number | null, of: Partial<Omit<Step, 'start'>> = {}): Step => ({
  ...{ id: newId(), start, text: '', ingredients: [], timing: null, touched: false },
  ...of,
});

type Placed = Step & { start: number };
/** The steps that have a place in the video, in its order. */
export const placed = (steps: Step[]) =>
  steps.filter((s): s is Placed => s.start !== null).sort((a, b) => a.start - b.start);

/** The placed steps as chapters of the video; a chapter's key is its step's id. */
export function chaptersOf(steps: Step[], duration: number, intro: boolean): Chapter[] {
  const there = placed(steps);
  return chapters(
    there.map((s) => s.start),
    duration,
    intro,
  ).map((c, i) => ({ ...c, key: there[i].id }));
}

/** Each step's words by its id, as the helpers in `chapters.ts` take them. */
export const wordsOf = (steps: Step[]): Record<string, string> =>
  Object.fromEntries(steps.map((s) => [s.id, s.text]));

/** Steps written in the recipe that have no place in the video yet, in its order. */
export const waiting = (steps: Step[]) => steps.filter((s) => s.start === null);

/**
 * A step from `t` on, unless that leaves a sliver: the next written one still without a place,
 * else a new, empty one.
 */
export function splitAt(steps: Step[], t: number, duration: number): Step[] {
  const marks = placed(steps).map((s) => s.start);
  if (addMark(marks, t, duration) === marks) return steps;
  const next = waiting(steps)[0];
  if (next) return steps.map((s) => (s.id === next.id ? { ...s, start: t, touched: true } : s));
  const before = steps.findLastIndex((s) => s.start !== null && s.start < t);
  return steps.toSpliced(before + 1, 0, newStep(t, { touched: true }));
}

/** Moves where a step starts, as far as its neighbours let it; it's yours from then on. */
export function moveCut(steps: Step[], id: string, t: number, duration: number): Step[] {
  const there = placed(steps);
  const at = there.findIndex((s) => s.id === id);
  if (at < 1) return steps;
  const least = there[at - 1].start + MIN_CHAPTER;
  const most = (there[at + 1]?.start ?? duration) - MIN_CHAPTER;
  if (least > most) return steps;
  const start = Math.max(least, Math.min(most, t));
  return steps.map((s) => (s.id === id ? { ...s, start, touched: true, check: undefined } : s));
}

/** The same ingredient twice is one, added up when both have the same unit. */
export function addUp(lines: StepLine[]): StepLine[] {
  const out: StepLine[] = [];
  for (const line of lines) {
    const name = line.name.trim().toLowerCase();
    const at = out.findIndex(
      (l) =>
        l.name.trim().toLowerCase() === name &&
        (l.qty === null || line.qty === null || l.unit === line.unit),
    );
    if (at < 0) {
      out.push(line);
      continue;
    }
    const had = out[at];
    const qty = had.qty === null ? line.qty : line.qty === null ? had.qty : had.qty + line.qty;
    out[at] = {
      ...(had.qty === null ? line : had),
      ...{ name: had.name, qty },
      ...((had.guess || line.guess) && { guess: true }),
    };
  }
  return out;
}

type Made = { steps: Step[]; intro: boolean; leftover: StepLine[] };
/**
 * Joins chapter `from` to the one before or after it: one step, with the words and ingredients of
 * both in order. An intro joined to its first step is no intro any more; a step joined to the
 * intro becomes part of it, and its ingredients are left over for the first step there is.
 */
export function merge({ steps, intro, leftover }: Made, from: number, into: number): Made {
  const there = placed(steps);
  const [a, b] = [there[Math.min(from, into)], there[Math.max(from, into)]];
  if (!a || !b || Math.abs(from - into) !== 1) return { steps, intro, leftover };
  const only = (one: Step) =>
    steps.flatMap((s) =>
      s.id === one.id ? [{ ...one, touched: true }] : s === a || s === b ? [] : [s],
    );
  if (intro && Math.min(from, into) === 0)
    return from === 0
      ? { steps: only({ ...b, start: a.start }), intro: false, leftover }
      : { steps: only(a), intro, leftover: [...leftover, ...b.ingredients] };
  const joined: Step = {
    ...a,
    text: [a.text.trim(), b.text.trim()].filter(Boolean).join(' '),
    ingredients: addUp([...a.ingredients, ...b.ingredients]),
    ...((a.typed || b.typed) && { typed: true }),
    // Read again from the words of both.
    timing: null,
    says: undefined,
  };
  return { steps: only(joined), intro, leftover };
}

/** How drafts were saved before steps had ids: everything keyed by its chapter's start. */
export type KeyedByStart = {
  marks: number[];
  text: Record<string, string>;
  ingredients: Record<string, StepLine[]>;
  timing?: Record<string, StepTiming>;
};

export const stepsFrom = ({ marks, text, ingredients, timing }: KeyedByStart): Step[] =>
  marks.map((start) => {
    const key = start.toFixed(2);
    const words = text[key] ?? '';
    const lines = ingredients[key] ?? [];
    return newStep(start, {
      ...{ text: words, ingredients: lines, timing: timing?.[key] ?? null },
      // Whatever was there, you wrote.
      touched: Boolean(words.trim() || lines.length),
    });
  });
