import type { Spot } from '@/lib/flight';

/** The small video on a timer: its size, corners, and distance from the card's edges. */
export const THUMB = { w: 48, h: 60, r: 8, in: 16 };
/** The card's corners (`rounded-lg`). */
const ROUND = 20;
/** How tall the fades at the top and bottom of the step's words are. */
export const FADE = 20;

/** What has to fit under the video without scrolling: "Step 3 of 7", five lines, and ingredients. */
const LINES = 5;
const NAME = 22;
const LINE = 30;
const GAP = 16;
const ROW = 45;
/** Lower than this there's no room for what's on it: then one ingredient fewer. */
const LEAST = 170;

/**
 * How tall cook mode's video is: what the words don't need, the same for every step, so nothing jumps.
 * `room` is what's between the header and the buttons, `font` how much larger the phone's text is.
 */
export function videoHeight({ room, card, font }: { room: number; card: number; font: number }) {
  const under = (rows: number) =>
    2 * FADE + (NAME + LINES * LINE) * font + GAP + rows * Math.max(ROW, 22 * font + 16);
  const high = [4, 3].map((rows) => room - under(rows)).find((h) => h >= LEAST) ?? LEAST;
  return Math.round(Math.min(high, card));
}

/** Where the video is: in the card (0), or small in the timer's corner (1). */
export const videoSpot = (
  t: number,
  { left, top, card, high }: { left: number; top: number; card: number; high: number },
): Spot => {
  'worklet';
  const to = (a: number, b: number) => a + (b - a) * t;
  return {
    x: left + to(card / 2, THUMB.in + THUMB.w / 2),
    y: top + to(high / 2, card - THUMB.in - THUMB.h / 2),
    w: to(card, THUMB.w),
    h: to(high, THUMB.h),
    r: to(ROUND, THUMB.r),
  };
};
