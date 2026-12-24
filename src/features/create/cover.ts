import { errorText, logEvent, pickCover } from '@/data';

import { MOST, SHORTLIST, spread } from '../../../supabase/functions/_shared/cover';
import { useDraft } from './draft-store';
import { withPictures, type SmallFrame } from './read-frames';
import { steady } from './steady';

/** Big enough to see whether it's sharp. */
const BIG = 540;
/** Seconds: closer to a cut, a picture can be half of each shot. */
const AT_A_CUT = 0.2;

/**
 * Picks the most appetizing shot of the video, for the recipe's poster everywhere. Nothing waits
 * for it: a recipe posted before it's there gets one on the server. Never throws.
 */
export async function chooseCover(uri: string, frames: SmallFrame[], cuts: number[]) {
  const began = Date.now();
  const mine = () => useDraft.getState().clip?.uri === uri;
  try {
    const { looked } = useDraft.getState();
    const written = (t: number) =>
      looked.some((s) => Math.abs(s.at - t) < 0.5 && s.text.trim().length > 0);
    const clean = frames.filter((f) => !cuts.some((c) => Math.abs(c - f.time) < AT_A_CUT));
    const plain = clean.filter((f) => !written(f.time));
    // Words all through it: then one with words it is.
    const some = spread(plain.length >= 8 ? plain : clean, MOST);
    if (!some.length) return;
    const pick = async (from: SmallFrame[]) =>
      (await steady(() => pickCover(from.map((f) => f.jpeg)))).map((i) => from[i]);
    const best = (await pick(some)).slice(0, SHORTLIST);
    if (!best.length || !mine()) return;
    // The first look is good enough if the second one doesn't work out.
    const bigger = await withPictures(uri, BIG, (at) => at(best.map((f) => f.time)))
      .then(async (big) => (await pick(big))[0] ?? big[0])
      .catch(() => best[0]);
    // Chosen by hand meanwhile: that stays.
    if (!mine() || useDraft.getState().coverChosen) return;
    useDraft.setState({
      coverAt: bigger.time,
      preview: { uri: `data:image/jpeg;base64,${bigger.jpeg}` },
    });
    logEvent('info', 'cover', `${some.length} pictures, at ${bigger.time.toFixed(1)}`, {
      ms: Date.now() - began,
    });
  } catch (e) {
    logEvent('error', 'cover', errorText(e), { ms: Date.now() - began });
  }
}
