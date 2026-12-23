import type { VideoPlayer, VideoThumbnail } from 'expo-video';
import { useEffect, useState } from 'react';

import { errorText, logEvent } from '@/data';

export type Frame = { time: number; image: VideoThumbnail | { uri: string } };

/**
 * Small frames across the whole video, one every `step` seconds, for the film strip.
 * None for sample clips (they have no file).
 */
export function useFrames(player: VideoPlayer | null, duration: number, step: number) {
  const [frames, setFrames] = useState<Frame[]>([]);
  // What happened, for the debug line the iOS screenshot build shows (EXPO_PUBLIC_DEBUG=1).
  const [note, setNote] = useState('no player yet');
  useEffect(() => {
    // Not every platform can read frames (the web preview can't).
    if (!player || !duration || typeof player.generateThumbnailsAsync !== 'function') return;
    let live = true;
    const times = Array.from({ length: Math.ceil(duration / step) }, (_, i) => i * step);
    let done = false;
    let attempt = 0;
    const generate = () => {
      attempt += 1;
      const tried = attempt;
      return Promise.resolve()
        .then(() => player.generateThumbnailsAsync(times, { maxWidth: 96 }))
        .then((images) => {
          // Asked before the video has loaded, iOS answers with no frames instead of an error:
          // that's not done. Try again once it's ready (now, if it already is).
          if (images.length === 0) {
            if (live) setNote(`try ${tried}: no frames yet (${player.status})`);
            if (player.status === 'readyToPlay' && tried < 4)
              setTimeout(() => void generate(), 400);
            return;
          }
          done = true;
          logEvent('info', 'frames', `generated ${images.length} of ${times.length}`, {
            attempt: tried,
            duration,
            status: player.status,
          });
          if (live) {
            setFrames(images.map((image, i) => ({ time: times[i], image })));
            setNote(`try ${tried}: ${images.length}/${times.length} frames (${player.status})`);
          }
        })
        .catch((e: unknown) => {
          if (live) setNote(`try ${tried} failed (${player.status}): ${errorText(e)}`);
          logEvent('error', 'frames', errorText(e), {
            attempt: tried,
            duration,
            status: player.status,
          });
        });
    };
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
  return { frames, note };
}
