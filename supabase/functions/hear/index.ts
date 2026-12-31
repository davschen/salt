// Writes out what's said in a new recipe's video, from its sound alone, so it doesn't wait for the
// upload. POST the .aac file → { cues: [{ start, end, text }] }, a sentence each, times in seconds
// of the sound. Neither the sound nor the words are kept or logged.
import { withSupabase } from 'npm:@supabase/server@1.10.0';

import { cuesFrom } from '../_shared/split-video.ts';
import { canHear, writeOut } from '../_shared/voice.ts';
import { tooMuch } from '../_shared/limits.ts';
import { took } from '../_shared/pictures.ts';
import { aacSeconds, tooLong } from '../_shared/longest.ts';

const json = (body: unknown, status = 200) => Response.json(body, { status });
/** Ten minutes at a phone's best sound. */
const MOST = 25_000_000;

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
    if (!ctx.userClaims?.id) return json({ error: 'Sign in first' }, 401);
    if (!canHear()) return json({ error: 'Not available' }, 503);
    if (Number(req.headers.get('content-length')) > MOST) return json({ error: 'Too long' }, 413);
    const sound = await req.arrayBuffer();
    const here = Date.now();
    if (!sound.byteLength) return json({ error: 'Send the sound' }, 400);
    if (sound.byteLength > MOST || tooLong(aacSeconds(new Uint8Array(sound))))
      return json({ error: 'Too long' }, 413);
    const enough = await tooMuch(ctx.userClaims.id, 'hear');
    if (enough) return enough;
    const began = Date.now();
    try {
      const words = await writeOut(new Blob([sound], { type: 'audio/aac' }));
      console.log('hear', sound.byteLength, 'bytes', words.length, 'words', Date.now() - began);
      return Response.json({ cues: cuesFrom(words) }, took(here));
    } catch (e) {
      console.error('hear', (e as Error).message);
      return json({ error: 'Couldn’t hear it' }, 502);
    }
  }),
};
