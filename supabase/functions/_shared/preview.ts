/** How much of a paid video everyone can watch, in seconds, from its start. */
export const PREVIEW = 10;

/** Where a paid video's free preview ends: 10 seconds, or half of a video under 20. */
export const previewEnd = (duration: number) =>
  duration > 0 ? Math.min(PREVIEW, duration / 2) : PREVIEW;
