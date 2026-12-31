import { useEffect, useState } from 'react';

import { errorText, logEvent } from '@/data';

import { exactly } from '../../../supabase/functions/_shared/tighten';
import { useDraft } from './draft-store';
import { withPictures, type SmallFrame } from './read-frames';

/** As those the split went by. Smaller ones (120) put a few cuts on the wrong side. */
const WIDTH = 200;

/** Each video's cuts, found once: the steps' starts and the bar you drag go by the same ones. */
const known = new Map<string, Promise<number[] | null>>();

export function cutsOf(uri: string, seen: SmallFrame[]): Promise<number[] | null> {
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
    void cutsOf(uri, seen);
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
