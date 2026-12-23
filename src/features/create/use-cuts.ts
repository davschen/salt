import { useEffect, useState } from 'react';

import { errorText, logEvent } from '@/data';

import { hardCuts } from '../../../supabase/functions/_shared/split-video';
import { tighten } from '../../../supabase/functions/_shared/tighten';
import { useDraft } from './draft-store';
import { withPictures } from './read-frames';

const WIDTH = 160;
/** After the screen has slid in. */
const LATER = 400;
/** Seconds beyond the stretch, so a change right at its ends shows. */
const ROUND = 1.5;

/**
 * The exact moments the shot changes in a stretch of the video, known before you drag so the bar can
 * stick to them. Roughly from the pictures the draft has, a second apart; then each made exact on
 * the phone. Null until they're ready, or without pictures (a posted recipe, a sample).
 */
export function useCuts(from: number, to: number): number[] | null {
  const uri = useDraft((d) => d.clip?.uri);
  const seen = useDraft((d) => d.seen);
  const [found, setFound] = useState<{ key: string; cuts: number[] } | null>(null);
  const key = `${uri} ${from} ${to}`;
  useEffect(() => {
    if (!uri || seen.length < 2 || to <= from) return;
    let live = true;
    const look = async () => {
      const began = Date.now();
      try {
        const frames = seen.filter((f) => f.time >= from - ROUND && f.time <= to + ROUND);
        const rough = hardCuts(frames);
        const cuts = rough.length
          ? await withPictures(uri, WIDTH, async (at) => {
              const exact: number[] = [];
              for (const cut of rough) {
                if (!live) break;
                exact.push(...(await tighten([cut], frames, [], [cut], at)));
              }
              return exact;
            })
          : [];
        if (!live) return;
        setFound({ key, cuts: cuts.filter((c) => c > from && c < to) });
        logEvent('info', 'exact', `${cuts.length} cuts to stick to`, { ms: Date.now() - began });
      } catch (e) {
        logEvent('error', 'exact', errorText(e));
      }
    };
    const id = setTimeout(() => void look(), LATER);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [uri, seen, from, to, key]);
  return found?.key === key ? found.cuts : null;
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
