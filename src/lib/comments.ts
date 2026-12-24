import type { Chapter, Comment } from '@/data';

/** Comments keep a moment of the video, never a step's number, so they follow when steps are moved or joined. */

/**
 * The moment to keep for a comment on a step (`step`: its place in `recipe.chapters`): where the video is paused,
 * if that's in the step, else the step's middle, so that a cut moved by a second doesn't carry it to the next.
 */
export function momentIn(
  chapters: Pick<Chapter, 'start'>[],
  duration: number,
  step: number,
  paused?: number,
): number {
  const from = chapters[step].start;
  const to = chapters[step + 1]?.start ?? duration;
  return paused !== undefined && paused >= from && paused < to ? paused : (from + to) / 2;
}

/** How many comments each step has, answers too, by the step's number. */
export function countByStep(comments: Comment[]): Record<number, number> {
  const counts: Record<number, number> = {};
  for (const { step } of comments) if (step) counts[step] = (counts[step] ?? 0) + 1;
  return counts;
}
