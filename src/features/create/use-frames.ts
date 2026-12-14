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
    // Not every platform can read frames (the web preview can't).
    if (!player || !duration || typeof player.generateThumbnailsAsync !== 'function') return;
    let live = true;
    const times = Array.from({ length: Math.ceil(duration / step) }, (_, i) => i * step);
    let done = false;
    const generate = () =>
      Promise.resolve()
        .then(() => player.generateThumbnailsAsync(times, { maxWidth: 96 }))
        .then((images) => {
          done = true;
          if (live) setFrames(images.map((image, i) => ({ time: times[i], image })));
        })
        .catch(() => undefined);
    void generate();
    // A freshly picked video may not be readable yet: try again once it is ready to play.
    const sub = player.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay' && !done) void generate();
    });
    return () => {
      live = false;
      sub.remove();
    };
  }, [player, duration, step]);
  return frames;
}
