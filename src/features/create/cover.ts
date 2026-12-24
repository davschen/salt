import { errorText, logEvent, pickCover } from '@/data';

import { apart, MOST, spread } from '../../../supabase/functions/_shared/cover';
import { useDraft } from './draft-store';
import { withPictures, type SmallFrame } from './read-frames';
import { steady } from './steady';

/** Big enough to see whether it's sharp. */
const BIG = 540;
const SMALL = 200;
/** Seconds: closer to a cut, a picture can be half of each shot. */
const AT_A_CUT = 0.2;

/**
 * Picks the most appetizing shots of the video, up to four; the best is the recipe's poster
 * everywhere, unless you've chosen one. Nothing waits for it: a recipe posted before they're there
 * gets them on the server. Never throws.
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
    const pick = async (from: SmallFrame[]) =>
      (await steady(() => pickCover(from.map((f) => f.jpeg)))).map((i) => from[i]);
    const best = some.length ? apart((await pick(some)).map((f) => f.time)) : [];
    if (!mine()) return;
    if (!best.length) return useDraft.setState({ coverPicks: [] });
    // The first look is good enough if the second one, bigger, doesn't work out.
    const big = await withPictures(uri, BIG, (at) => at(best)).catch(() => []);
    const order = big.length > 1 ? await pick(big).catch(() => []) : [];
    if (!mine()) return;
    const covers = [...new Set([...order.map((f) => f.time), ...best])];
    const first = big.find((f) => f.time === covers[0]);
    useDraft.setState({
      coverPicks: covers,
      ...(!useDraft.getState().coverChosen && {
        ...{ coverAt: covers[0], ...(first && { preview: shown(first) }) },
      }),
    });
    logEvent('info', 'cover', `${some.length} pictures, at ${covers[0].toFixed(1)}`, {
      ...{ picks: covers.length, ms: Date.now() - began },
    });
  } catch (e) {
    logEvent('error', 'cover', errorText(e), { ms: Date.now() - began });
    if (mine()) useDraft.setState({ coverPicks: [] });
  }
}

const shown = (f: SmallFrame) => ({ uri: `data:image/jpeg;base64,${f.jpeg}` });

/** The picture of the moment it's shown by, for while it uploads. A posted recipe has its own. */
export async function showCover() {
  const { clip, coverAt, postId } = useDraft.getState();
  if (!clip?.uri || coverAt === undefined || postId) return;
  const [f] = await withPictures(clip.uri, BIG, (at) => at([coverAt])).catch(() => []);
  const now = useDraft.getState();
  if (f && now.clip?.uri === clip.uri && now.coverAt === coverAt)
    useDraft.setState({ preview: shown(f) });
}

/** A draft opened again: its thumbnail's picture, and Salt's picks if it's from before those. */
export async function openCover() {
  const { clip, coverPicks, auto } = useDraft.getState();
  void showCover();
  // Not split yet: the picks come with that.
  if (!clip || coverPicks || auto !== 'done') return;
  const { uri, duration } = clip;
  if (!uri) return useDraft.setState({ coverPicks: [] });
  const times = Array.from({ length: MOST }, (_, i) => ((i + 0.5) * duration) / MOST);
  const frames = await withPictures(uri, SMALL, (at) => at(times)).catch(() => []);
  await chooseCover(uri, frames, []);
}

/** Which one a recipe goes out with: that tells how good Salt's picks are. */
export function noteCover() {
  const { coverPicks = [], coverAt, coverChosen = false } = useDraft.getState();
  if (coverAt === undefined) return;
  const rank = coverPicks.indexOf(coverAt) + 1;
  logEvent('info', 'cover', `posted with ${rank ? `pick ${rank}` : 'their own'}`, {
    ...{ chosen: coverChosen, picks: coverPicks.length },
  });
}
