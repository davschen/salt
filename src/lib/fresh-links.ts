import { QueryClientContext } from '@tanstack/react-query';
import { useEventListener } from 'expo';
import type { VideoPlayer } from 'expo-video';
import { useContext, useRef, useState } from 'react';

import { logEvent } from '@/data';

import { withPlayer } from './players';

/** How often each video has been asked for again, by its address without the token, which changes. */
const asked = new Map<string, number>();
const MOST = 2;
const WAIT = 1500;

/** A pull to refresh: every video that gave up may try again. */
export const askAgain = () => asked.clear();

/** The video itself: its address without the link's token. */
const videoOf = (uri: string | undefined) => uri?.split('?')[0];

/**
 * The link to play. Every time a recipe is asked for again its video comes with another token, and a player
 * given another address starts over from 0. So the same video keeps the link it has until that fails.
 */
export function useSteadyLink(uri: string | undefined) {
  const [link, setLink] = useState(uri);
  const [broken, setBroken] = useState(false);
  if (uri !== link && (broken || videoOf(uri) !== videoOf(link))) {
    setLink(uri);
    setBroken(false);
  }
  return { link, latest: uri, onBroken: () => setBroken(true) };
}

/**
 * A video online that won't load may only have a link that ran out: takes the newer one if it's there, else asks
 * for its recipe again, once or twice. When the new link works it goes on from where it was (`goBack` false:
 * the caller sees to that), instead of staying a gray box.
 */
export function useFreshLinks(
  player: VideoPlayer,
  { link, latest, onBroken }: ReturnType<typeof useSteadyLink>,
  plays: boolean,
  goBack = true,
) {
  const client = useContext(QueryClientContext);
  /** Where it was when its link failed. */
  const at = useRef<number | null>(null);
  useEventListener(player, 'statusChange', ({ status, error }) => {
    if (status === 'readyToPlay' && at.current !== null) {
      const was = at.current;
      at.current = null;
      withPlayer(player, (p) => {
        if (goBack && p.currentTime < was - 0.5) p.currentTime = was;
        if (plays) p.play();
      });
    }
    if (status !== 'error' || !link?.startsWith('http')) return;
    at.current ??= withPlayer(player, (p) => p.currentTime) || 0;
    const video = videoOf(link)!;
    const times = asked.get(video) ?? 0;
    logEvent('error', 'video', `didn’t load: ${error?.message ?? 'no reason'}`, { times });
    onBroken();
    if (latest !== link || times >= MOST) return;
    asked.set(video, times + 1);
    setTimeout(() => void client?.invalidateQueries(), WAIT);
  });
}
