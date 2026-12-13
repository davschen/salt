import type { VideoPlayer, VideoThumbnail } from 'expo-video';
import { useEffect, useState } from 'react';

export type Frame = { time: number; image: VideoThumbnail };

/**
 * Small frames across the whole video, one every `step` seconds, for the film strip.
 * None for sample clips (they have no file).
 */
export function useFrames(player: VideoPlayer | null, duration: number, step: number) {
  const [frames, setFrames] = useState<Frame[]>([]);
  useEffect(() => {
    if (!player || !duration) return;
    let live = true;
    const times = Array.from({ length: Math.ceil(duration / step) }, (_, i) => i * step);
    player
      .generateThumbnailsAsync(times, { maxWidth: 96 })
      .then((images) => {
        if (live) setFrames(images.map((image, i) => ({ time: times[i], image })));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [player, duration, step]);
  return frames;
}
