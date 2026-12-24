import type { Spot } from '@/lib/flight';

/** The small video on a timer: its size, corners, and distance from the card's edges. */
export const THUMB = { w: 48, h: 60, r: 8, in: 16 };
/** The card's corners (`rounded-lg`). */
const ROUND = 20;
/** How tall the fades at the top and bottom of the step's words are. */
export const FADE = 20;

/** Where the video is: in the card (0), or small in the timer's corner (1). */
export const videoSpot = (
  t: number,
  { left, top, card }: { left: number; top: number; card: number },
): Spot => {
  'worklet';
  const to = (a: number, b: number) => a + (b - a) * t;
  return {
    x: left + to(card / 2, THUMB.in + THUMB.w / 2),
    y: top + to(card / 2, card - THUMB.in - THUMB.h / 2),
    w: to(card, THUMB.w),
    h: to(card, THUMB.h),
    r: to(ROUND, THUMB.r),
  };
};
