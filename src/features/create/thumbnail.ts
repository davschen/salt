import { errorText, logEvent } from '@/data';

import { useDraft } from './draft-store';
import { withPictures } from './read-frames';

/** Big enough to stand in for the video while it uploads. */
const BIG = 540;
const NONE: number[] = [];

/** Shows its row once Salt keeps more than one pick (`coverPicks`, the backend's): until then, only here. */
export const PICKS_KEPT = process.env.EXPO_PUBLIC_DATA === 'sample';

/** Takes this moment as the recipe's picture. `mine`: off the strip, not one of Salt's picks. */
function choose(coverAt: number, mine: boolean) {
  const { clip, postId, coverPicks = NONE } = useDraft.getState();
  useDraft.setState({ coverAt, coverMine: mine, coverChosen: true });
  const rank = coverPicks.indexOf(coverAt) + 1;
  logEvent('info', 'cover', `chose ${mine || !rank ? 'their own' : `pick ${rank}`}`);
  // Of a posted recipe, Mux makes the picture; of a new one, the phone does.
  if (postId || !clip?.uri) return;
  withPictures(clip.uri, BIG, (at) => at([coverAt])).then(
    ([big]) => {
      // Another one was chosen meanwhile.
      if (big && useDraft.getState().coverAt === coverAt)
        useDraft.setState({ preview: { uri: `data:image/jpeg;base64,${big.jpeg}` } });
    },
    (e: unknown) => logEvent('error', 'cover', errorText(e)),
  );
}

/** The recipe's picture as it is now, and what there is to choose from. */
export function useThumbnail() {
  const at = useDraft((d) => d.coverAt);
  const mine = useDraft((d) => Boolean(d.coverMine));
  const picks = useDraft((d) => d.coverPicks);
  const working = useDraft((d) => d.auto === 'waiting' || d.auto === 'working');
  /** Salt is still looking: skeletons, not "none". */
  const choosing = !picks && working;
  return { at, mine, picks: picks ?? NONE, choosing, choose };
}
