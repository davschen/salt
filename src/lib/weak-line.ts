import { useEffect, useEffectEvent, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import type { Line } from '@/data';

/** The owner's words (2026-12-29); "full" are the planner's. A line for each sentence, so no word is left alone. */
export const STOPPED = 'Your connection is too weak right now.\nYour recipe is saved.';
export const FULL = 'Salt can’t take new videos right now.\nYour recipe is saved.';

/** A line stays at least this long, so a connection that comes and goes doesn't flicker. */
const STAY = 2000;

type Shown = Exclude<Line['is'], 'fine' | 'offline'>;

export type Weak = { is: Shown; line: string } | null;

/**
 * What to say about a weak connection, if anything: each thing for 2 seconds at least, then what's true by then. A
 * screen reader hears each once. No connection at all has words of its own.
 */
export function useWeak({ is, sent, total }: Line): Weak {
  const wanted = is === 'fine' || is === 'offline' ? null : is;
  const [shown, setShown] = useState({ is: wanted, held: wanted !== null });
  // Nothing to hold back: it shows at once.
  if (!shown.held && shown.is !== wanted) setShown({ is: wanted, held: wanted !== null });
  const { held } = shown;
  useEffect(() => {
    if (!held) return;
    const id = setTimeout(() => setShown((s) => ({ ...s, held: false })), STAY);
    return () => clearTimeout(id);
  }, [shown.is, held]);

  // What has to go is still being counted in the first seconds: the number waits rather than going back.
  const percent = total ? Math.min(100, Math.floor((sent / total) * 100)) : 0;
  const [most, setMost] = useState(percent);
  if (percent > most || (!sent && most)) setMost(percent);

  const line =
    shown.is &&
    {
      slow: `Slow connection. ${most}% sent`,
      stalled: 'Weak connection. Trying again',
      stopped: STOPPED,
      full: FULL,
    }[shown.is];
  const say = useEffectEvent(() => {
    if (line) AccessibilityInfo.announceForAccessibility(line);
  });
  useEffect(() => say(), [shown.is]);
  return shown.is && line ? { is: shown.is, line } : null;
}
