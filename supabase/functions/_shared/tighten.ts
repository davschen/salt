import type { Tiny } from './jpeg.ts';
import { difference, hardCuts, pauseBefore, tinyOf, type Cue, type Frame } from './split-video.ts';

/**
 * The exact moments, on the phone and without asking any model. Salt places the steps by pictures a
 * second apart: `exactly` finds where each shot really changes, and `tighten` moves the starts there.
 */

/** Times the gap round a change is halved: a second becomes 0.06. */
const ROUNDS = 4;

type Small = { time: number; tiny: Tiny };
const small = (f: Frame): Small => ({ time: f.time, tiny: tinyOf(f) });

/**
 * Where the shot changes, to about a frame. Roughly from pictures a second apart, then every one of
 * them closer in each round, so many take hardly longer than a few.
 */
export async function exactly(
  frames: Frame[],
  /** Pictures at exactly these moments; null for one that can't be had. */
  framesAt: (times: number[]) => Promise<(Frame | null)[]>,
): Promise<number[]> {
  const gaps = hardCuts(frames).map((cut) => {
    const k = frames.findLastIndex((f) => f.time < cut);
    return { before: small(frames[k]), after: small(frames[k + 1]) };
  });
  for (let round = 0; gaps.length && round < ROUNDS; round++) {
    const middles = await framesAt(gaps.map((g) => (g.before.time + g.after.time) / 2));
    for (const [i, gap] of gaps.entries()) {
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
  return gaps.map((g) => Math.round(g.after.time * 100) / 100);
}

/** Seconds: a change or a sentence further from the guess than this is another one. */
const NEAR = 1.2;
/** The voice picks the moment, the cut the frame: a cut this long before the sentence, or after. */
const BEFORE = 1;
const AFTER = 0.3;

/** Where a step starts now, and what it went by; null when it stayed. */
export type Start = { at: number; by: 'cut' | 'voice' | null };

export function tighten(
  /** Where the steps start now, in order. */
  starts: number[],
  cues: Cue[],
  /** Where the shot changes, exactly. */
  cuts: number[],
): Start[] {
  const moved = starts.map((start): Start => {
    if (!start) return { at: 0, by: null };
    // Salt puts a step at a sentence in the pause before it.
    const told = cues.find((c) => c.start - start > -0.05 && c.start - start < 0.35);
    if (told) return voiced(told, cues, cuts);
    const cut = nearest(cuts, start, NEAR);
    if (cut !== null) return { at: cut, by: 'cut' };
    const at = nearest(
      cues.map((c) => c.start),
      start,
      NEAR,
    );
    const cue = cues.find((c) => c.start === at);
    return cue ? voiced(cue, cues, cuts) : { at: start, by: null };
  });
  // Never out of order or on top of each other: then the guess stays.
  return moved.map(({ at, by }, i) => {
    const [least, most] = [(moved[i - 1]?.at ?? -1) + 1, (moved[i + 1]?.at ?? Infinity) - 1];
    return at >= least && at <= most
      ? { at: Math.round(at * 100) / 100, by }
      : { at: starts[i], by: null };
  });
}

/** Where a step that begins with this sentence starts: on the cut beside it, or in the pause before. */
function voiced(cue: Cue, cues: Cue[], cuts: number[]): Start {
  const beside = cuts.filter((c) => c >= cue.start - BEFORE && c <= cue.start + AFTER);
  const cut = nearest(beside, cue.start, BEFORE);
  return cut === null ? { at: pauseBefore(cue, cues), by: 'voice' } : { at: cut, by: 'cut' };
}

const nearest = (times: number[], to: number, most: number) =>
  times.reduce<number | null>(
    (best, t) =>
      Math.abs(t - to) <= most && (best === null || Math.abs(t - to) < Math.abs(best - to))
        ? t
        : best,
    null,
  );
