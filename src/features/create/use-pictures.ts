import { useEffect, useState } from 'react';

import { errorText, logEvent } from '@/data';

import { useDraft } from './draft-store';
import { picturesAt } from './read-frames';

/**
 * A picture of the video at each of these moments, by time: from those Salt read, or (a draft
 * opened again) read now. None for sample clips, which have no video.
 */
export function usePictures(times: number[]): (time: number) => string | undefined {
  const { clip, seen, auto, postId } = useDraft();
  const [own, setOwn] = useState<Record<string, string>>({});
  const uri = clip?.uri;
  const missing = seen.length ? [] : times.filter((t) => !(t.toFixed(2) in own));
  const wanted = JSON.stringify(missing);
  // Salt reads the whole video anyway while it works.
  // A posted recipe's come from Mux (`edit-post.ts`).
  const idle = !postId && (auto === 'done' || auto === 'failed');
  useEffect(() => {
    const at = JSON.parse(wanted) as number[];
    if (!uri || !idle || !at.length) return;
    let live = true;
    picturesAt(uri, at).then(
      (read) => {
        if (!live) return;
        const more = read.map((f) => [f.time.toFixed(2), `data:image/jpeg;base64,${f.jpeg}`]);
        setOwn((had) => ({ ...had, ...Object.fromEntries(more) }));
      },
      (e: unknown) => logEvent('error', 'frames', errorText(e)),
    );
    return () => {
      live = false;
    };
  }, [uri, idle, wanted]);

  return (time) => {
    if (!seen.length) return own[time.toFixed(2)];
    // The first one after it starts: just before could still be the last shot.
    const frame = seen.find((f) => f.time >= time - 0.05) ?? seen.at(-1)!;
    return `data:image/jpeg;base64,${frame.jpeg}`;
  };
}
