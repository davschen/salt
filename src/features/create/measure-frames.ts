import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { VideoPlayer } from 'expo-video';

import { errorText, logEvent } from '@/data';

let measured: string | undefined;

/**
 * Temporary (docs/tasks/split-video.md, Task 2; remove once the owner has decided): how long this
 * phone takes to read a video as the splitter would need it, a small frame every half second, and
 * to turn those into files it could send. Only times and counts are logged. Once per video.
 */
export async function measureFrames(player: VideoPlayer, uri: string, duration: number) {
  if (measured === uri) return;
  measured = uri;
  try {
    const times = Array.from({ length: Math.floor(duration / 0.5) }, (_, i) => i * 0.5);
    const began = Date.now();
    const images = await player.generateThumbnailsAsync(times, { maxWidth: 240 });
    const read = Date.now();
    // JavaScript can't see a thumbnail's pixels: this is how they'd get out.
    let characters = 0;
    for (const image of images) {
      const small = await ImageManipulator.manipulate(image).renderAsync();
      const { base64 } = await small.saveAsync({
        base64: true,
        compress: 0.6,
        format: SaveFormat.JPEG,
      });
      characters += base64?.length ?? 0;
    }
    const off = images.map((image) => Math.abs(image.actualTime - image.requestedTime));
    logEvent('info', 'split-frames', `read ${images.length} of ${times.length}`, {
      duration,
      readMs: read - began,
      encodeMs: Date.now() - read,
      kilobytes: Math.round((characters * 0.75) / 1000),
      worstOffSeconds: Math.max(0, ...off),
    });
  } catch (e) {
    logEvent('error', 'split-frames', errorText(e), { duration });
  }
}
