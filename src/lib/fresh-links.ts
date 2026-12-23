import { QueryClientContext } from '@tanstack/react-query';
import { useEventListener } from 'expo';
import type { VideoPlayer } from 'expo-video';
import { useContext, useRef } from 'react';

import { logEvent } from '@/data';

/** How often each video has been asked for again, by its address without the token, which changes. */
const asked = new Map<string, number>();
const MOST = 2;
const WAIT = 1500;

/**
 * A video online that won't load may only have a link that ran out: asks for its recipe again,
 * once or twice, and plays on when the new link works, instead of staying a gray box.
 */
export function useFreshLinks(player: VideoPlayer, uri: string | undefined, plays: boolean) {
  const client = useContext(QueryClientContext);
  const broken = useRef(false);
  useEventListener(player, 'statusChange', ({ status, error }) => {
    if (status === 'readyToPlay' && broken.current) {
      broken.current = false;
      if (plays) player.play();
    }
    if (status !== 'error' || !uri?.startsWith('http')) return;
    broken.current = true;
    const video = uri.split('?')[0];
    const times = asked.get(video) ?? 0;
    logEvent('error', 'video', `didn’t load: ${error?.message ?? 'no reason'}`, { times });
    if (times >= MOST) return;
    asked.set(video, times + 1);
    setTimeout(() => void client?.invalidateQueries(), WAIT);
  });
}
