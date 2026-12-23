import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { createVideoPlayer, type VideoPlayer } from 'expo-video';

import { logEvent } from '@/data';

import { steady } from './steady';

export type SmallFrame = { time: number; jpeg: string };

/** The server takes 400: long videos get them further apart. */
const MOST = 360;
const WIDTH = 200;
/** Read a few at a time, so a phone never holds them all. */
const BATCH = 12;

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
): Promise<SmallFrame[]> {
  const player = createVideoPlayer(uri);
  try {
    await ready(player);
    const step = Math.max(1, duration / MOST);
    const times = Array.from({ length: Math.ceil(duration / step) }, (_, i) => i * step);
    const began = Date.now();
    const frames: SmallFrame[] = [];
    for (let i = 0; i < times.length; i += BATCH) {
      // Left midway, it carries on from here when you're back.
      const images = await steady(() =>
        player.generateThumbnailsAsync(times.slice(i, i + BATCH), { maxWidth: WIDTH }),
      );
      for (const image of images) {
        // JavaScript can't see a thumbnail's pixels: this is how they get out.
        const small = await ImageManipulator.manipulate(image).renderAsync();
        const { base64 } = await small.saveAsync({
          ...{ base64: true, compress: 0.6, format: SaveFormat.JPEG },
        });
        const time = Math.round(image.actualTime * 100) / 100;
        if (base64 && time > (frames.at(-1)?.time ?? -1)) frames.push({ time, jpeg: base64 });
      }
      onFrames([...frames]);
    }
    logEvent('info', 'split', `read ${frames.length} of ${times.length} frames`, {
      duration,
      ms: Date.now() - began,
      kilobytes: Math.round(frames.reduce((n, f) => n + f.jpeg.length, 0) / 1000),
    });
    if (!frames.length) throw new Error('No frames');
    return frames;
  } finally {
    player.release();
  }
}

/** Pictures at these moments only, for a draft opened again: each step's own. */
export async function picturesAt(uri: string, times: number[]): Promise<SmallFrame[]> {
  const player = createVideoPlayer(uri);
  try {
    await ready(player);
    const images = await player.generateThumbnailsAsync(times, { maxWidth: WIDTH });
    return await Promise.all(
      images.map(async (image, i) => {
        const small = await ImageManipulator.manipulate(image).renderAsync();
        const { base64 } = await small.saveAsync({
          ...{ base64: true, compress: 0.6, format: SaveFormat.JPEG },
        });
        return { time: times[i], jpeg: base64 ?? '' };
      }),
    );
  } finally {
    player.release();
  }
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
