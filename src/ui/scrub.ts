/** Where a touch on a chapter bar is in the video. Times count from the start of the bar. */

const sum = (spans: number[]) => spans.reduce((a, b) => a + b, 0);

/** Where piece `i` starts, in seconds. */
export const startOf = (spans: number[], i: number) => sum(spans.slice(0, i));

/** The piece playing at this moment, and how far through it that is (0 to 1). */
export function pieceAt(spans: number[], at: number): { index: number; progress: number } {
  let start = 0;
  for (const [index, span] of spans.entries()) {
    if (at < start + span || index === spans.length - 1)
      return { index, progress: Math.max(0, Math.min(1, (at - start) / Math.max(0.1, span))) };
    start += span;
  }
  return { index: 0, progress: 0 };
}

/** The moment under a finger `x` points along: of the whole bar, or `within` one piece of it. */
export function momentAt(x: number, width: number, spans: number[], within?: number): number {
  const part = Math.max(0, Math.min(1, x / Math.max(1, width)));
  return within === undefined
    ? part * sum(spans)
    : startOf(spans, within) + part * (spans[within] ?? 0);
}

/** Where a swipe up (1) or down (-1) with a screen reader goes: a piece on, or 2 seconds `within` one. */
export function nudged(spans: number[], at: number, by: 1 | -1, within?: number): number {
  if (within !== undefined) {
    const start = startOf(spans, within);
    return Math.max(start, Math.min(start + (spans[within] ?? 0), at + by * 2));
  }
  const { index } = pieceAt(spans, at);
  return startOf(spans, Math.max(0, Math.min(spans.length - 1, index + by)));
}
