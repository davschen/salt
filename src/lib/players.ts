import { useReleasingSharedObjectWithLifecycle } from 'expo';
import { createVideoPlayer, type VideoPlayer } from 'expo-video';
import { createContext, use, useEffect, useEffectEvent, useState } from 'react';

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

/** Players nobody shows any more that were still starting: they're let go of once they've started. */
const starting = new Set<VideoPlayer>();
/** Those that were given a video. An empty one can go at once. */
const given = new WeakSet<VideoPlayer>();
/** Ready isn't quite done: it reads the video's tracks after that (ms). */
const [AFTER, MOST] = [1000, 10_000];
/** While others are still starting a new one waits this long, so that opening and closing fast doesn't pile them up (ms). */
const WAITS = 400;

/**
 * Lets go of a player, but never of one that's still starting: expo-video goes on telling about its tracks from another
 * thread, and that ends the app (github.com/expo/expo/issues/55909; the owner, 2026-12-25: cook mode opened and closed fast).
 */
export function letGo(player: VideoPlayer) {
  const status = withPlayer(player, (p) => p.status);
  if (!given.has(player) || status === 'readyToPlay' || status === 'error') return player.release();
  withPlayer(player, (p) => {
    p.muted = true;
    p.pause();
  });
  starting.add(player);
  let last: ReturnType<typeof setTimeout>;
  const go = () => {
    clearTimeout(last);
    said.remove();
    starting.delete(player);
    player.release();
  };
  const said = player.addListener('statusChange', (now) => {
    if (now.status !== 'readyToPlay' && now.status !== 'error') return;
    clearTimeout(last);
    last = setTimeout(go, AFTER);
  });
  last = setTimeout(go, MOST);
}

/** A player with a video, or the promise of one. `letGo` ends it. */
export function startPlayer(uri: string | null) {
  const player = createVideoPlayer(uri);
  if (uri) given.add(player);
  return player;
}

/** True: a page is on its way in, and loading its videos would make it stutter. They wait, and their stills show. */
export const PlayersWait = createContext(false);

/** As expo's `useVideoPlayer`, for every video in the app: it lets go of its player with `letGo`. */
export function usePlayer(uri: string | null, setup: (player: VideoPlayer) => void): VideoPlayer {
  const [may, setMay] = useState(() => starting.size === 0);
  useEffect(() => {
    if (may) return;
    const id = setTimeout(() => setMay(true), WAITS);
    return () => clearTimeout(id);
  }, [may]);
  const source = may && !use(PlayersWait) ? uri : null;
  /** Another address didn't go in: a new player. */
  const [failed, setFailed] = useState(0);
  return useReleasingSharedObjectWithLifecycle<VideoPlayer>(
    {
      factory: () => {
        const player = startPlayer(source);
        setup(player);
        return player;
      },
      shouldRecreate: (_, { previousDependencies, dependencies }) =>
        previousDependencies[1] !== dependencies[1],
      update: (player) => {
        if (source) given.add(player);
        return player.replaceAsync(source).catch(() => setFailed((n) => n + 1));
      },
      release: letGo,
    },
    [source, failed],
  );
}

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
