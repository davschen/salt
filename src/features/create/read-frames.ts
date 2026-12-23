import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { createVideoPlayer, type VideoPlayer, type VideoThumbnail } from 'expo-video';
import { Platform } from 'react-native';

import { logEvent, underWay, type getStoryboard } from '@/data';

import { steady } from './steady';

export type SmallFrame = { time: number; jpeg: string };

/** The server takes 400: long videos get them further apart. */
const MOST = 360;
const WIDTH = 200;
/** Long side of the pictures Salt reads the words on screen in. */
const BIG = 850;
/** Seconds of video Salt looks at in one go. */
const PART = 15;
/** Read a few at a time, so a phone never holds them all. */
const BATCH = 12;
/** Seconds between pictures that are worth filling. */
const GAP = 1.6;

/**
 * Small pictures of a video, one a second, for the server to split it by. Each has the time
 * it's really from, which can differ from the one asked for. Has a player of its own, so it can
 * run while you're still writing the recipe.
 */
export async function readFrames(
  uri: string,
  duration: number,
  /** The pictures so far, as they come. */
  onFrames: (frames: SmallFrame[]) => void,
  /** Each part of the video as soon as it's read, in pictures big enough to read the words on. */
  onPart: (big: SmallFrame[]) => void = () => {},
): Promise<SmallFrame[]> {
  const player = createVideoPlayer(uri);
  try {
    await ready(player);
    const step = Math.max(1, duration / MOST);
    const began = Date.now();
    let frames: SmallFrame[] = [];
    let encoding = 0;
    let big: SmallFrame[] = [];
    let bigKilobytes = 0;
    /** Reads these moments; `quick` takes the nearest picture before each that's stored whole. */
    const read = async (times: number[], quick: boolean, until: number) => {
      for (let i = 0; i < times.length; i += BATCH) {
        const some = times.slice(i, i + BATCH);
        void underWay(`reading ${quick ? 'quick' : 'exact'} pictures from ${i} of ${times.length}`);
        // Left midway, it carries on from here when you're back.
        const images = await steady(() =>
          player.generateThumbnailsAsync(
            // iOS insists on exact pictures, which it has to work out from the ones before, unless
            // one of the moments is past the end (expo-video's VideoThumbnailGenerator.swift).
            quick ? [...some, duration + 1] : some,
            { maxWidth: BIG, maxHeight: BIG },
          ),
        );
        const since = Date.now();
        const small: SmallFrame[] = [];
        for (const image of images) {
          // The moment past the end was only asked for to be quick.
          if (image.actualTime >= until) continue;
          const both = await inTwoSizes(image);
          small.push(both.small);
          big.push(both.big);
        }
        encoding += Date.now() - since;
        const all = [...frames, ...small.filter((f) => f.jpeg)].sort((a, b) => a.time - b.time);
        frames = all.filter((f, k) => k === 0 || f.time > all[k - 1].time);
        onFrames(frames);
      }
    };
    const times = Array.from({ length: Math.ceil(duration / step) }, (_, i) => i * step);
    let quick = 0;
    for (let from = 0; from < duration; from += PART * step) {
      const to = Math.min(duration, from + PART * step);
      const here = times.filter((t) => t >= from && t < to);
      const had = frames.length;
      big = [];
      if (Platform.OS === 'ios')
        await read(here, true, to).catch((e: unknown) =>
          logEvent('info', 'split', `quick: ${String(e)}`),
        );
      quick += frames.length - had;
      // What's missing after that: everything elsewhere, and on iOS only where they're far apart.
      const near = (t: number) => {
        const before = frames.findLast((f) => f.time <= t)?.time ?? -step;
        const after = frames.find((f) => f.time > t)?.time ?? to;
        return after - before <= Math.max(GAP, step * GAP) || t - before < step / 2;
      };
      await read(
        here.filter((t) => !near(t)),
        false,
        to,
      );
      // Once each, in order.
      const part = big
        .filter((f) => f.jpeg && f.time >= from)
        .sort((a, b) => a.time - b.time)
        .filter((f, k, all) => k === 0 || f.time > all[k - 1].time);
      bigKilobytes += part.reduce((n, f) => n + f.jpeg.length, 0) / 1000;
      if (part.length) onPart(part);
    }
    void underWay('pictures read');
    logEvent('info', 'split', `read ${frames.length} of ${times.length} frames`, {
      ...{ duration, quick, encodeMs: encoding, ms: Date.now() - began },
      big: Math.round(bigKilobytes),
      kilobytes: Math.round(frames.reduce((n, f) => n + f.jpeg.length, 0) / 1000),
    });
    if (!frames.length) throw new Error('No frames');
    return frames;
  } finally {
    player.release();
  }
}

/** Pictures at these moments only, for a draft opened again: each step's own. */
export const picturesAt = (uri: string, times: number[]) =>
  withPictures(uri, WIDTH, (at) => at(times));

/** Opens the video once for pictures at several rounds of moments. */
export async function withPictures<T>(
  uri: string,
  maxWidth: number,
  work: (at: (times: number[]) => Promise<SmallFrame[]>) => Promise<T>,
): Promise<T> {
  const player = createVideoPlayer(uri);
  try {
    await ready(player);
    return await work(async (times) => {
      const images = await player.generateThumbnailsAsync(times, { maxWidth });
      const frames: SmallFrame[] = [];
      for (const [i, image] of images.entries())
        frames.push({ ...(await encoded(image)), time: times[i] });
      return frames;
    });
  } finally {
    player.release();
  }
}

type Board = NonNullable<Awaited<ReturnType<typeof getStoryboard>>>;

/** The small pictures of a posted video, cut out of the one image Mux keeps them in. */
export async function cutOut(
  { url, tile_width, tile_height, tiles }: Board,
  onFrames: (frames: SmallFrame[]) => void,
): Promise<void> {
  const sheet = await ImageManipulator.manipulate(url).renderAsync();
  const size = { width: tile_width, height: tile_height };
  const frames: SmallFrame[] = [];
  for (const { start, x, y } of tiles) {
    const tile = await ImageManipulator.manipulate(sheet)
      .crop({ originX: x, originY: y, ...size })
      .renderAsync();
    const { base64 } = await tile.saveAsync({
      ...{ base64: true, compress: 0.6, format: SaveFormat.JPEG },
    });
    frames.push({ time: start, jpeg: base64 ?? '' });
    if (frames.length % BATCH === 0) onFrames([...frames]);
  }
  onFrames(frames);
}

/** A thumbnail big enough to read, and small. */
async function inTwoSizes(image: VideoThumbnail) {
  const time = Math.round(image.actualTime * 100) / 100;
  const full = await ImageManipulator.manipulate(image).renderAsync();
  const little = await ImageManipulator.manipulate(full).resize({ width: WIDTH }).renderAsync();
  const jpeg = async (of: typeof full, compress: number) =>
    (await of.saveAsync({ ...{ base64: true, compress, format: SaveFormat.JPEG } })).base64 ?? '';
  return {
    big: { time, jpeg: await jpeg(full, 0.5) },
    small: { time, jpeg: await jpeg(little, 0.6) },
  };
}

/** JavaScript can't see a thumbnail's pixels: this is how they get out. */
async function encoded(image: VideoThumbnail): Promise<SmallFrame> {
  const small = await ImageManipulator.manipulate(image).renderAsync();
  const { base64 } = await small.saveAsync({
    ...{ base64: true, compress: 0.6, format: SaveFormat.JPEG },
  });
  return { time: Math.round(image.actualTime * 100) / 100, jpeg: base64 ?? '' };
}

/** Asked before the video has loaded, iOS answers with no frames. */
const ready = (player: VideoPlayer) =>
  new Promise<void>((resolve, reject) => {
    if (player.status === 'readyToPlay') return resolve();
    const late = setTimeout(() => reject(new Error('The video didn’t open')), 20_000);
    const sub = player.addListener('statusChange', ({ status, error }) => {
      if (status !== 'readyToPlay' && status !== 'error') return;
      clearTimeout(late);
      sub.remove();
      if (status === 'error') reject(new Error(error?.message ?? 'The video didn’t open'));
      else resolve();
    });
  });
