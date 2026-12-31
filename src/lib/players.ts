import type { VideoPlayer } from 'expo-video';
import { createContext, useEffect, useEffectEvent } from 'react';

import { errorText, logEvent } from '@/data';

/*
 * A player belongs to the view that made it, and the phone frees it when that view goes. Someone else may still
 * hold it: the player a Home card lent, the video that flies home. Reading or setting anything of a freed one throws,
 * and ends the app (2026-12-24: flip fast, then close).
 */

/** Does something with a player that may be another view's. Freed already: nothing, and a line in the log. */
export function withPlayer<T>(
  player: VideoPlayer,
  then: (player: VideoPlayer) => T,
): T | undefined {
  try {
    return then(player);
  } catch (e) {
    logEvent('error', 'video', `player was gone: ${errorText(e)}`);
    return undefined;
  }
}

/** True: a page is on its way in, and loading its videos would make it stutter. They wait, and their stills show. */
export const PlayersWait = createContext(false);

const listeners = new Set<(player: VideoPlayer) => void>();

/** For the view that made it: says that it's going, to whoever else has it. */
export function useLends(player: VideoPlayer | null) {
  useEffect(() => {
    if (!player) return;
    return () => listeners.forEach((l) => l(player));
  }, [player]);
}

/** For whoever holds another view's player: it's going, let go of it. */
export function usePlayerGone(onGone: (player: VideoPlayer) => void) {
  const gone = useEffectEvent(onGone);
  useEffect(() => {
    const hear = (player: VideoPlayer) => gone(player);
    listeners.add(hear);
    return () => {
      listeners.delete(hear);
    };
  }, []);
}
