import { useEffect, useState } from 'react';

import { errorText, logEvent } from '@/data';

import { difference, hardCuts, tinyOf } from '../../../supabase/functions/_shared/split-video';
import { useDraft } from './draft-store';
import { withPictures, type SmallFrame } from './read-frames';

const WIDTH = 160;
/** Times the gap round a change is halved: a second becomes 0.06. */
const ROUNDS = 4;
/** After Salt's own look for the steps' starts, which reads the video too. */
const LATER = 900;

type Look = (times: number[]) => Promise<(SmallFrame | null)[]>;

/**
 * Where the shot changes, to about a frame. Roughly from pictures a second apart, then every one of
 * them closer in each round, so many take no longer than a few.
 */
export async function exactly(frames: SmallFrame[], at: Look): Promise<number[]> {
  const small = (f: SmallFrame) => ({ time: f.time, tiny: tinyOf(f) });
  const gaps = hardCuts(frames).map((cut) => {
    const k = frames.findLastIndex((f) => f.time < cut);
    return { before: small(frames[k]), after: small(frames[k + 1]) };
  });
  for (let round = 0; gaps.length && round < ROUNDS; round++) {
    const middles = await at(gaps.map((g) => (g.before.time + g.after.time) / 2));
    gaps.forEach((gap, i) => {
      const frame = middles[i];
      if (!frame) return;
      const middle = small(frame);
      // Like the picture after the change: it came earlier.
      if (difference(middle.tiny, gap.after.tiny) < difference(gap.before.tiny, middle.tiny))
        gap.after = middle;
      else gap.before = middle;
    });
  }
  return gaps.map((g) => Math.round(g.after.time * 100) / 100);
}

/** Each video's cuts, found once. */
const known = new Map<string, Promise<number[] | null>>();

function cutsOf(uri: string, seen: SmallFrame[]): Promise<number[] | null> {
  // A posted recipe's video streams, and pictures can't be read from a stream.
  if (uri.startsWith('http')) return Promise.resolve(null);
  const key = `${uri} ${seen.length}`;
  const already = known.get(key);
  if (already) return already;
  const began = Date.now();
  const look = withPictures(uri, WIDTH, (at) => exactly(seen, at)).then(
    (cuts) => {
      logEvent('info', 'exact', `${cuts.length} cuts to stick to`, { ms: Date.now() - began });
      return cuts;
    },
    (e: unknown) => {
      logEvent('error', 'exact', errorText(e));
      return null;
    },
  );
  known.set(key, look);
  return look;
}

/** Finds a new recipe's cuts once Salt is done with it, so they're there before a step opens. */
export function useCutsSoon() {
  const uri = useDraft((d) => d.clip?.uri);
  const seen = useDraft((d) => d.seen);
  const done = useDraft((d) => d.auto === 'done');
  useEffect(() => {
    if (!uri || !done || seen.length < 2) return;
    const id = setTimeout(() => void cutsOf(uri, seen), LATER);
    return () => clearTimeout(id);
  }, [uri, seen, done]);
}

/**
 * The exact moments the shot changes in a stretch of the video, known before you drag so the bar can
 * stick to them. Null until they're ready, or without pictures (a posted recipe, a sample).
 */
export function useCuts(from: number, to: number): number[] | null {
  const uri = useDraft((d) => d.clip?.uri);
  const seen = useDraft((d) => d.seen);
  const [found, setFound] = useState<{ uri: string; cuts: number[] } | null>(null);
  useEffect(() => {
    if (!uri || seen.length < 2) return;
    let live = true;
    void cutsOf(uri, seen).then((cuts) => live && cuts && setFound({ uri, cuts }));
    return () => {
      live = false;
    };
  }, [uri, seen]);
  return found && found.uri === uri ? found.cuts.filter((c) => c > from && c < to) : null;
}

/** Points: this close to a cut the bar goes onto it, and it stays until the finger is this far off. */
const ON = 9;
const OFF = 16;

/** Cuts with room to drag between them: of two close together, the first. */
export const roomy = (cuts: number[], perSecond: number) =>
  cuts.reduce<number[]>(
    (kept, c) =>
      kept.length && (c - kept.at(-1)!) * perSecond < 2 * OFF + ON ? kept : [...kept, c],
    [],
  );

/** The cut a finger at `t` holds the bar on, if any. `perSecond` is the strip's points a second. */
export function stuckOn(
  t: number,
  was: number | null,
  cuts: number[],
  perSecond: number,
): number | null {
  if (was !== null && Math.abs(t - was) * perSecond <= OFF) return was;
  return cuts.find((c) => Math.abs(t - c) * perSecond <= ON) ?? null;
}
