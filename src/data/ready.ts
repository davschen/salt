import { Image } from 'expo-image';

import { queryClient } from './cache';
import type { Media } from './types';

/**
 * A recipe you've just posted, between its upload and its video being ready online (about a
 * minute): meanwhile you see the copy on this phone. Nobody else sees the recipe yet.
 */
const here = new Map<string, Media>();
export const holdMedia = (id: string, media: Media) => void here.set(id, media);
export const heldMedia = (id: string) => here.get(id);

const EVERY = 3000;
/** Something's wrong with it: the next time it's listed, we look again. */
const MOST = 15 * 60_000;
const looking = new Map<string, Promise<boolean>>();

/**
 * Looks every few seconds until the video's links come, then swaps them in, its picture loaded
 * first so nothing blinks. False when it took too long. Never throws.
 */
export function whenReady(
  id: string,
  links: () => Promise<{ poster?: string } | undefined>,
): Promise<boolean> {
  const already = looking.get(id);
  if (already) return already;
  const look = async () => {
    const until = Date.now() + MOST;
    while (Date.now() < until) {
      const found = await links().catch(() => undefined);
      if (found) {
        if (found.poster) await Image.prefetch(found.poster).catch(() => false);
        here.delete(id);
        await queryClient.invalidateQueries();
        return true;
      }
      await new Promise((next) => setTimeout(next, EVERY));
    }
    return false;
  };
  const mine = look().finally(() => looking.delete(id));
  looking.set(id, mine);
  return mine;
}
