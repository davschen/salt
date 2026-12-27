// Picks the cover of a new recipe's video (_shared/cover.ts). The phone asks twice: with small
// pictures of the whole video, then with the best of those bigger.
// POST { pictures: jpeg[] } → { best: number[] }: their places, the best first. Nothing is kept.
import { withSupabase } from 'npm:@supabase/server@1.10.0';

import { askAI, hasAI } from '../_shared/ai.ts';
import { coverQuestion, MOST, readCover } from '../_shared/cover.ts';
import { tooMuch } from '../_shared/limits.ts';

const json = (body: unknown, status = 200) => Response.json(body, { status });

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
    if (!ctx.userClaims?.id) return json({ error: 'Sign in first' }, 401);
    if (!hasAI()) return json({ error: 'Not available' }, 503);
    const { pictures } = await req.json().catch(() => ({}));
    const good = (Array.isArray(pictures) ? pictures : []).filter(
      (p): p is string => typeof p === 'string' && p.length > 0 && p.length < 300_000,
    );
    if (!good.length || good.length > MOST || good.length !== pictures.length)
      return json({ error: 'Send some pictures' }, 400);
    const enough = await tooMuch(ctx.userClaims.id, 'cover');
    if (enough) return enough;
    const began = Date.now();
    try {
      const best = readCover(await askAI(coverQuestion(good)), good.length);
      console.log('cover', good.length, 'pictures', best.length, 'picked', Date.now() - began);
      return json({ best });
    } catch (e) {
      console.error('cover', (e as Error).message);
      return json({ error: 'Try again' }, 502);
    }
  }),
};
