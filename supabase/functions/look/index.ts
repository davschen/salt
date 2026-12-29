// Writes down what a part of a new recipe's video shows (_shared/look.ts): the words on screen and
// what the hands do. The phone sends about 15 seconds at a time, big enough to read.
// POST { frames: [{ time, jpeg }] } → { seen: Seen[] }. Nothing of it is kept or logged.
import { withSupabase } from 'npm:@supabase/server@1.10.0';

import { askAI, hasAI } from '../_shared/ai.ts';
import { lookQuestion, PART, readLook } from '../_shared/look.ts';
import type { Frame } from '../_shared/split-video.ts';
import { tooMuch } from '../_shared/limits.ts';
import { asked, took } from '../_shared/pictures.ts';
import { tooLong } from '../_shared/longest.ts';

const json = (body: unknown, status = 200) => Response.json(body, { status });

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
    if (!ctx.userClaims?.id) return json({ error: 'Sign in first' }, 401);
    if (!hasAI()) return json({ error: 'Not available' }, 503);
    const { frames } = await asked(req);
    const here = Date.now();
    const good: Frame[] = (Array.isArray(frames) ? frames : []).filter(
      (f: Partial<Frame> | null) =>
        typeof f?.time === 'number' && typeof f?.jpeg === 'string' && f.jpeg.length < 500_000,
    );
    if (!good.length || good.length > PART) return json({ error: 'Send some pictures' }, 400);
    if (good.some((f) => tooLong(f.time))) return json({ error: 'Too long' }, 413);
    const enough = await tooMuch(ctx.userClaims.id, 'look');
    if (enough) return enough;
    const began = Date.now();
    try {
      const seen = readLook(await askAI(lookQuestion(good)));
      console.log('look', good.length, 'pictures', seen.length, 'lines', Date.now() - began);
      return Response.json({ seen }, took(here));
    } catch (e) {
      console.error('look', (e as Error).message);
      return json({ error: 'Try again' }, 502);
    }
  }),
};
