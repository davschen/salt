/**
 * Chapters of a recipe video. Marks are the start times (seconds) of each chapter; the first is
 * always 0. With an introduction, chapter 0 is "Intro" and the rest are Step 1, 2...; without
 * one, they are Step 1, 2, 3...
 */
export type Chapter = { index: number; start: number; end: number; name: string; key: string };

/** Shortest chapter allowed, in seconds, so a split can't create a sliver. */
export const MIN_CHAPTER = 1;

/** Text for a chapter is keyed by its start time, so splitting keeps earlier descriptions. */
export const chapterKey = (start: number) => start.toFixed(2);

export function chapters(marks: number[], duration: number, intro: boolean): Chapter[] {
  return marks.map((start, i) => ({
    index: i,
    start,
    end: marks[i + 1] ?? duration,
    name: intro ? (i === 0 ? 'Intro' : `Step ${i}`) : `Step ${i + 1}`,
    key: chapterKey(start),
  }));
}

/** Adds a split at `t` unless it would leave a chapter shorter than MIN_CHAPTER. */
export function addMark(marks: number[], t: number, duration: number): number[] {
  if (t < MIN_CHAPTER || t > duration - MIN_CHAPTER) return marks;
  if (marks.some((m) => Math.abs(m - t) < MIN_CHAPTER)) return marks;
  return [...marks, t].sort((a, b) => a - b);
}

/** Removes the split that starts chapter `index` (merging it into the one before). Never the first. */
export function removeMark(marks: number[], index: number): number[] {
  if (index <= 0 || index >= marks.length) return marks;
  return marks.filter((_, i) => i !== index);
}

/** Index of the chapter playing at time `t`. */
export function chapterAt(list: Chapter[], t: number): number {
  let found = 0;
  list.forEach((c, i) => {
    if (t >= c.start - 0.01) found = i;
  });
  return found;
}

export function firstUndescribed(list: Chapter[], text: Record<string, string>): number {
  return list.findIndex((c) => !(text[c.key] ?? '').trim());
}

/**
 * The first chapter, at or before `upto`, still without a description (other than `skip`), or
 * -1. The composer works through these in order.
 */
export function firstUndescribedUpTo(
  list: Chapter[],
  text: Record<string, string>,
  upto: number,
  skip = -1,
): number {
  return list.findIndex((c, i) => i <= upto && i !== skip && !(text[c.key] ?? '').trim());
}

/**
 * Which chapter to describe after a split at `time` (`list` is the chapters after the split):
 * the first one before the split you haven't described yet, else the new chapter the split
 * just started.
 */
export function describeAfterSplit(
  list: Chapter[],
  text: Record<string, string>,
  time: number,
): number {
  const started = chapterAt(list, time);
  const earlier = firstUndescribedUpTo(list, text, started - 1);
  return earlier >= 0 ? earlier : started;
}

/** Why Next is disabled on the chapters screen, or '' when every chapter is described. */
export function nextReason(list: Chapter[], text: Record<string, string>): string {
  const i = firstUndescribed(list, text);
  if (i < 0) return '';
  return `Describe ${list[i].name === 'Intro' ? 'the intro' : list[i].name} first`;
}

/** The prompt shown in an empty chapter description. */
export function askFor(chapter: Chapter): string {
  return `${chapter.name === 'Intro' ? 'The whole recipe in one sentence' : 'What do you do in this step?'} (required)`;
}

/** "3:24" */
export function timecode(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
