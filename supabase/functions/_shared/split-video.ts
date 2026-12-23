import { tinyJpeg, type Tiny } from './jpeg.ts';
import type { Ingredient } from './read-recipe.ts';

/** What a recipe video is split by: its pictures, their hard cuts, and what's said in it. */
export type Frame = { time: number; jpeg: string };
/** A step the creator wrote (or that was read from what they pasted). */
export type Written = { text: string; ingredients: Ingredient[] };
export type Cue = { start: number; end: number; text: string };

export const MAX_FRAMES = 400;

/** How different two frames look, 0 to 1: colours moved between coarse bins, in 4 x 4 areas, so a
 * hand moving counts for little and a new shot for a lot. */
export function difference(a: Tiny, b: Tiny): number {
  let total = 0;
  for (let cell = 0; cell < 16; cell++) {
    const count = (t: Tiny) => {
      const bins = new Array<number>(24).fill(0);
      const [x0, x1] = [cell % 4, (cell % 4) + 1].map((n) => Math.floor((n * t.width) / 4));
      const y = Math.floor(cell / 4);
      const [y0, y1] = [y, y + 1].map((n) => Math.floor((n * t.height) / 4));
      const share = 1 / (6 * Math.max(1, (x1 - x0) * (y1 - y0)));
      for (let py = y0; py < y1; py++)
        for (let px = x0; px < x1; px++)
          for (let c = 0; c < 3; c++)
            bins[c * 8 + (t.rgb[(py * t.width + px) * 3 + c] >> 5)] += share;
      return bins;
    };
    const [p, q] = [count(a), count(b)];
    total += p.reduce((sum, n, i) => sum + Math.abs(n - q[i]), 0);
  }
  return total / 16;
}

/** A frame as `difference` compares it. Throws at a picture it can't read. */
export const tinyOf = (f: Frame): Tiny =>
  tinyJpeg(Uint8Array.from(atob(f.jpeg), (c) => c.charCodeAt(0)));

/** Wherever the picture changes far more than it does around then, in seconds. */
export function hardCuts(frames: Frame[]): number[] {
  let tiny: Tiny[];
  try {
    tiny = frames.map(tinyOf);
  } catch {
    return []; // the model still sees the frames
  }
  const change = tiny.slice(1).map((t, i) => difference(tiny[i], t));
  return change.flatMap((v, i) => {
    const near = [...change.slice(Math.max(0, i - 4), i), ...change.slice(i + 1, i + 5)];
    const usual = near.sort((a, b) => a - b)[Math.floor(near.length / 2)] ?? 0;
    // Fast editing hides itself in `usual`; a change this big is a cut whatever is around it.
    if (!(v > 0.45 || (v > 0.3 && v > usual * 1.6))) return [];
    // It's somewhere between the two frames: say the middle.
    return [Math.round((frames[i].time + frames[i + 1].time) * 50) / 100];
  });
}

/** A word somebody says, with its times in seconds. */
export type Word = { text: string; start: number; end: number };

/** How long before a sentence its step starts, if there's a pause that long. */
const BREATH = 0.3;
/** Just before a sentence, in the pause before it. */
export function pauseBefore(cue: Cue, cues: Cue[]): number {
  const ended = cues.findLast((c) => c.start < cue.start)?.end ?? 0;
  return Math.max(0, cue.start - Math.min(BREATH, Math.max(0, cue.start - ended)));
}

/** Words as sentences: a new one after a full stop, or a pause. */
export function cuesFrom(words: Word[]): Cue[] {
  const cues: Cue[] = [];
  let open = false;
  for (const { text, start, end } of words) {
    const last = cues.at(-1);
    if (open && last && start - last.end < 1) {
      last.text += ` ${text}`;
      last.end = end;
    } else cues.push({ start, end, text });
    open = !/[.!?。！？]["”)]?$/.test(text);
  }
  return cues;
}
