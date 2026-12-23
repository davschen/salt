import { today, type Creator } from '@/data';
import { effectiveFee } from '@/lib/pricing';

/** The share of what subscribers pay that you keep today (before card fees): 90%, or 100% while founding. */
export const creatorShare = (creator: Creator | undefined, day = today()) =>
  1 - effectiveFee(creator, day) / 100;

/** What your subscribers pay you a month, after salt's share. */
export function earningsThisMonth(creator: Creator | undefined) {
  return creator ? creator.subscribers * creator.price * creatorShare(creator) : 0;
}
