import type { Creator } from '@/data';

/** salt keeps 10%; you keep the rest of what subscribers pay (before card fees). */
export const CREATOR_SHARE = 0.9;

/** What your subscribers pay you a month, after salt's share. */
export function earningsThisMonth(creator: Creator | undefined) {
  return creator ? creator.subscribers * creator.price * CREATOR_SHARE : 0;
}
