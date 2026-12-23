import type { Ingredient, Timing } from '@/data';

import { addMark, chapters, type Chapter } from './chapters';

/** An ingredient in the making. `counted`: no unit on purpose ("2 eggs"). */
export type StepLine = Ingredient & { counted?: true };

/** A step's timing: read from its words, or `mine` once you've changed it. */
export type StepTiming = { timing: Timing | null; mine?: true };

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

/** Takes away the cut that starts chapter `index`, and that step. Never the first. */
export function unsplitAt(steps: Step[], index: number): Step[] {
  const gone = index > 0 ? placed(steps)[index] : undefined;
  return gone ? steps.filter((s) => s.id !== gone.id) : steps;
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
