import { errorText, logEvent } from '@/data';

import { hardCuts } from '../../../supabase/functions/_shared/split-video';
import { tighten } from '../../../supabase/functions/_shared/tighten';
import { withPictures } from './read-frames';

/** Seconds: a shot change this close to where you let go is the one you meant. */
export const CLOSE = 0.5;
/** Pictures this far apart find the change; then the gap round it is halved. */
const APART = 0.1;
const WIDTH = 160;

/** The exact moment the shot changes near here, or null with none that close. Never throws. */
export async function cutNear(uri: string, at: number, duration: number): Promise<number | null> {
  const began = Date.now();
  const times = Array.from({ length: 11 }, (_, i) => at + (i - 5) * APART).filter(
    (t) => t >= 0 && t < duration,
  );
  try {
    const cut = await withPictures(uri, WIDTH, async (picturesAt) => {
      const frames = await picturesAt(times);
      const [near] = hardCuts(frames).sort((a, b) => Math.abs(a - at) - Math.abs(b - at));
      if (near === undefined) return null;
      const [exact] = await tighten([at], frames, [], [near], picturesAt);
      return Math.abs(exact - at) <= CLOSE + APART ? exact : null;
    });
    logEvent('info', 'exact', cut === null ? 'no cut near' : 'settled on a cut', {
      ms: Date.now() - began,
    });
    return cut;
  } catch (e) {
    logEvent('error', 'exact', errorText(e), { ms: Date.now() - began });
    return null;
  }
}
