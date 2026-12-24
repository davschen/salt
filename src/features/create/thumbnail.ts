import { logEvent } from '@/data';

import { showCover } from './cover';
import { useDraft } from './draft-store';

const NONE: number[] = [];

/** Takes this moment as the recipe's picture. `mine`: off the strip, not one of Salt's picks. */
export function choose(coverAt: number, mine: boolean) {
  const { coverPicks = NONE } = useDraft.getState();
  useDraft.setState({ coverAt, coverMine: mine, coverChosen: true });
  const rank = coverPicks.indexOf(coverAt) + 1;
  logEvent('info', 'cover', `chose ${mine || !rank ? 'their own' : `pick ${rank}`}`);
  void showCover();
}

/** The recipe's picture as it is now, and what there is to choose from. */
export function useThumbnail() {
  const at = useDraft((d) => d.coverAt);
  const mine = useDraft((d) => Boolean(d.coverMine));
  const picks = useDraft((d) => d.coverPicks);
  const failed = useDraft((d) => d.auto === 'failed');
  /** Salt is still looking: skeletons, not "none". */
  const choosing = !picks && !failed;
  return { at, mine, picks: picks ?? NONE, choosing, choose };
}
