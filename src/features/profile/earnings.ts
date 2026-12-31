import { today, type Creator, type Growth } from '@/data';
import { effectiveFee } from '@/lib/pricing';

import { creatorGets } from '../../../supabase/functions/_shared/pricing';

/** The share of what subscribers pay that you keep today (before card fees): 90%, or 100% while founding. */
export const creatorShare = (creator: Creator | undefined, day = today()) =>
  1 - effectiveFee(creator, day) / 100;

/**
 * What your subscribers bring you a month, in dollars, after salt's share and the card fees: each at the price
 * they joined at.
 */
export function earningsThisMonth(
  creator: Creator | undefined,
  growth: Pick<Growth, 'paying'> | undefined,
  day = today(),
): number {
  const fee = effectiveFee(creator, day);
  return (growth?.paying ?? []).reduce(
    (sum, { cents, people }) => sum + (people * creatorGets(fee, cents)) / 100,
    0,
  );
}
