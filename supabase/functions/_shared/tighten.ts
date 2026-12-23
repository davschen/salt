import type { Tiny } from './jpeg.ts';
import { difference, pauseBefore, tinyOf, type Cue, type Frame } from './split-video.ts';

/**
 * Moves the starts of steps to the exact moment. Salt's first guess goes by pictures a second apart;
 * this looks closer round each one, without asking any model:
 * - where the shot changes nearby, it halves the gap between the pictures either side of the change;
 * - a start that's at a sentence already stays there;
 * - in one long take, it goes to just before the sentence that begins there.
 * Runs on the phone, on pictures it reads from the video.
 */

/** Seconds: a change further from the guess than this is another one. */
const NEAR = 1.2;
/** Times the gap is halved: a second becomes 0.06. */
const ROUNDS = 4;

export async function tighten(
  /** Where the steps start now, in order. */
  starts: number[],
  frames: Frame[],
  cues: Cue[],
  /** Where the shot changes, as the split found them (`hardCuts`). */
  cuts: number[],
  /** Pictures at exactly these moments; null for one that can't be had. */
  framesAt: (times: number[]) => Promise<(Frame | null)[]>,
): Promise<number[]> {
  // It starts with a sentence already: a shot change nearby would cut into it.
  const said = starts.map((start) =>
    cues.some((c) => c.start - start > -0.05 && c.start - start < 0.35),
  );
  const gaps = starts.map((start, i) => {
    if (said[i]) return null;
    const cut = nearest(cuts, start);
    if (cut === null || !start || Math.abs(cut - start) > NEAR) return null;
    const at = frames.findLastIndex((f) => f.time < cut);
    return frames[at] && frames[at + 1]
      ? { before: small(frames[at]), after: small(frames[at + 1]) }
      : null;
  });
  for (let round = 0; round < ROUNDS; round++) {
    const open = gaps.filter((g) => g !== null);
    if (!open.length) break;
    const middles = await framesAt(open.map((g) => (g.before.time + g.after.time) / 2));
    for (const [i, gap] of open.entries()) {
      const frame = middles[i];
      if (!frame) continue;
      const middle = small(frame);
      // Like the picture after the change: it came earlier.
      if (difference(middle.tiny, gap.after.tiny) < difference(gap.before.tiny, middle.tiny))
        gap.after = middle;
      else gap.before = middle;
      // A phone has a screen to draw meanwhile.
      await new Promise((next) => setTimeout(next));
    }
  }
  const moved = starts.map((start, i) => {
    const gap = gaps[i];
    if (gap) return gap.after.time;
    if (said[i]) return start;
    return start ? (sentence(start, cues) ?? start) : 0;
  });
  // Never out of order or on top of each other: then the guess stays.
  return moved.map((at, i) => {
    const [least, most] = [(moved[i - 1] ?? -1) + 1, (moved[i + 1] ?? Infinity) - 1];
    return at >= least && at <= most ? Math.round(at * 100) / 100 : starts[i];
  });
}

type Small = { time: number; tiny: Tiny };
const small = (f: Frame): Small => ({ time: f.time, tiny: tinyOf(f) });

const nearest = (times: number[], to: number) =>
  times.reduce<number | null>(
    (best, t) => (best === null || Math.abs(t - to) < Math.abs(best - to) ? t : best),
    null,
  );

/** Just before the sentence that begins nearest to this, in the pause before it. */
function sentence(start: number, cues: Cue[]): number | null {
  const at = nearest(
    cues.map((c) => c.start),
    start,
  );
  if (at === null || Math.abs(at - start) > NEAR) return null;
  return pauseBefore(
    cues.find((c) => c.start === at)!,
    cues,
  );
}
