import { errorText, logEvent, type Cue } from '@/data';
import { MIN_CHAPTER } from '@/lib/chapters';
import { placed } from '@/lib/steps';

import { tighten } from '../../../supabase/functions/_shared/tighten';
import { useDraft } from './draft-store';
import type { SmallFrame } from './read-frames';
import { cutsOf } from './use-cuts';

/**
 * Moves each step's start to the exact moment, once Salt has placed them all: the pictures it went
 * by are a second apart. Nothing waits for it, and nobody sees it. A step you've changed, watched
 * or previewed stays where it is. Never throws.
 */
export async function exactCuts(uri: string, frames: SmallFrame[], cues: Cue[]) {
  const began = Date.now();
  const were = placed(useDraft.getState().steps);
  try {
    const cuts = await cutsOf(uri, frames);
    // The pictures couldn't be read: that's in the log already.
    if (!cuts) return;
    const found = tighten(
      were.map((s) => s.start),
      cues,
      cuts,
    );
    const starts = found.map((f) => f.at);
    const to = new Map(were.map((s, i) => [s.id, starts[i]]));
    useDraft.setState(({ first }) => ({
      first: first && {
        ...first,
        steps: first.steps.map((s) => ({ ...s, start: to.get(s.id) ?? s.start })),
      },
    }));
    let moved = 0;
    were.forEach((was, i) => {
      const { steps, opened } = useDraft.getState();
      const now = placed(steps);
      const k = now.findIndex((s) => s.id === was.id);
      const step = now[k];
      const to = starts[i];
      if (!step || step.touched || step.start !== was.start || to === was.start) return;
      if (opened === 'all' || opened.includes(step.id)) return;
      const least = (now[k - 1]?.start ?? -MIN_CHAPTER) + MIN_CHAPTER;
      const most = (now[k + 1]?.start ?? Infinity) - MIN_CHAPTER;
      if (to < least || to > most) return;
      useDraft.setState({ steps: steps.map((s) => (s.id === step.id ? { ...s, start: to } : s)) });
      moved++;
    });
    /** The steps that went by this, counted from 1. */
    const by = (what: 'cut' | 'voice') =>
      found.flatMap((f, i) => (f.by === what ? [i + 1] : [])).join(' ');
    logEvent('info', 'exact', `moved ${moved} of ${were.length}`, {
      ...{ ms: Date.now() - began, cut: by('cut'), voice: by('voice') },
    });
  } catch (e) {
    logEvent('error', 'exact', errorText(e), { ms: Date.now() - began });
  }
}
