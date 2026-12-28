// Links to a recipe's video and its picture, signed. Who may have them is decided before this.
import type Mux from 'npm:@mux/mux-node@15.5.1';

import { streamParams } from './preview.ts';

export type Playable = { duration: number; cover_at: number | null; mux_playback_id: string };

/** `open`: the whole video. Else it stops after the preview, and nothing in the link can change that. */
export async function playLinks(mux: Mux, r: Playable, open: boolean) {
  const pid = r.mux_playback_id;
  const [poster, token] = await Promise.all([
    mux.jwt.signPlaybackId(pid, {
      ...{ type: 'thumbnail', expiration: '1d' },
      ...(r.cover_at !== null && { params: { time: String(r.cover_at) } }),
    }),
    mux.jwt.signPlaybackId(pid, {
      type: 'video',
      expiration: '6h',
      params: streamParams(open, r.duration),
    }),
  ]);
  return {
    stream: `https://stream.mux.com/${pid}.m3u8?token=${token}`,
    // Phones keep it by its address without the token: the moment tells a new one from the old.
    poster:
      `https://image.mux.com/${pid}/thumbnail.jpg?token=${poster}` +
      (r.cover_at === null ? '' : `#${r.cover_at}`),
  };
}
