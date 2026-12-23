/** How much of a paid video everyone can watch, in seconds, from its start. */
export const PREVIEW = 10;

/** Where a paid video's free preview ends: 10 seconds, or half of a video under 20. */
export const previewEnd = (duration: number) =>
  duration > 0 ? Math.min(PREVIEW, duration / 2) : PREVIEW;

/** What's signed into a video link: a locked one stops after the preview, with or without an intro. */
export const streamParams = (open: boolean, duration: number) =>
  open ? undefined : { asset_end_time: String(previewEnd(duration)) };

/** The moment each step's still is of, by position. Locked: the intro's only, if it has one. */
export function stillsAt(
  open: boolean,
  r: { intro: boolean; duration: number; chapters: { position: number; start: number }[] },
): [position: number, time: number][] {
  const chapters = [...r.chapters].sort((a, b) => a.position - b.position);
  return chapters.flatMap((c, i): [number, number][] => {
    if (!open && !(r.intro && c.position === 0)) return [];
    return [[c.position, (c.start + (chapters[i + 1]?.start ?? r.duration)) / 2]];
  });
}
