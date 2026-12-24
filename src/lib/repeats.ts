import type { Chapter } from '@/data';

import { comesBack, cooks, doingOf, isLoose, isRest, needsOf } from './timing';

/** What's done again and again in a recipe: four folds in one step, or a fold in each of two. */

type Steps = (Pick<Chapter, 'timing'> & { text?: string })[];
/** One time a step is done. */
export type Unit = { step: number; round: number };
export type Run = { verb: string; units: Unit[] };

/** The step only says to do the one before again. */
const AGAIN = /^\s*repeat\b|\b(once more|one more time)\b/i;

/** What's done more than once: by one step, or by steps that follow each other with nothing but rests between. */
export function runsOf(chapters: Steps, first = 0): Run[] {
  const runs: Run[] = [];
  /** What the last thing done was, while something can still join it. */
  let open: { key: string; run: Run } | null = null;
  chapters.forEach((chapter, step) => {
    const { timing, text = '' } = chapter;
    if (step < first) return;
    if (!timing) return void (open = null);
    const loose = timing.rounds.some((r) => isLoose(chapter, r));
    if (isRest(chapter)) {
      if (loose) open = null;
      return;
    }
    const often = timing.rounds.length > 1 && comesBack(timing);
    const { does = '' } = timing;
    // In a step done several times the verb is what's done again: "Flip", while it grills.
    const named = does.toLowerCase().includes(timing.verb.toLowerCase());
    const verb = often && !named ? timing.verb : doingOf(chapter);
    const units = (often ? timing.rounds : [null]).map((_, round) => ({ step, round }));
    const key = `${verb}|${timing.label}`.toLowerCase();
    if (!verb || (cooks(chapter) && !often)) open = null;
    else if (open && !cooks(chapter) && (open.key === key || AGAIN.test(text)))
      open.run.units.push(...units);
    else {
      open = { key, run: { verb, units } };
      runs.push(open.run);
    }
    if (loose) open = null;
  });
  return runs.filter((r) => r.units.length > 1);
}

/** Which time of a run something is, if it's in one. `n` counts from 0. */
export function timeOf(runs: Run[], { step, round }: Unit) {
  for (const run of runs) {
    const n = run.units.findIndex((u) => u.step === step && u.round === round);
    if (n >= 0) return { run, n };
  }
  return null;
}

const ORDINALS =
  'first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth'.split(' ');
/** "first fold", "second time" (for a pair of verbs). */
export const nthOf = ({ verb }: Run, n: number) =>
  `${ORDINALS[n] ?? `${n + 1}th`} ${/\s/.test(verb) ? 'time' : verb.toLowerCase()}`;
/** "twice", "4 times". */
export const timesWord = (n: number) => (n === 2 ? 'twice' : `${n} times`);
/** "Fold 3 of 4"; null when it isn't done again. */
export function countOf(chapters: Steps, first: number, unit: Unit) {
  const time = timeOf(runsOf(chapters, first), unit);
  return time && `${time.run.verb} ${time.n + 1} of ${time.run.units.length}`;
}

/** What waits for a step's wait: its own next time, or the first step that needs it. Null: it's ready then. */
export function heldBy(chapters: Steps, first: number, { step, round }: Unit): Unit | null {
  if (round + 1 < (chapters[step].timing?.rounds.length ?? 0)) return { step, round: round + 1 };
  const needs = needsOf(chapters, first);
  const next = needs.findIndex((n, i) => i > step && n.includes(step));
  return next < 0 ? null : { step: next, round: 0 };
}

export const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** What it's called when its turn comes: "Third fold", "Shape", "Step 6". */
export function nameOfUnit(chapters: Steps, first: number, unit: Unit) {
  const time = timeOf(runsOf(chapters, first), unit);
  // The first of several is all of them still to do.
  if (time?.n) return upper(/\s/.test(time.run.verb) ? time.run.verb : nthOf(time.run, time.n));
  return time?.run.verb ?? doingOf(chapters[unit.step]) ?? `Step ${unit.step - first + 1}`;
}
