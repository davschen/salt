// Reads each step's timing out of a recipe's captions, before it's published (cook mode task 4).
// POST { title, chapters: string[], notes?: { recipe, starts, cues, seen } } → { timing: (Timing | null)[], failed }, one per caption
// (send the intro's as ""). `failed`: the words give times but none could be read, so ask again later.
import { withSupabase } from 'npm:@supabase/server@1.10.0';

import { askAI, hasAI } from '../_shared/ai.ts';
import { seenFrom, seenLines } from '../_shared/look.ts';
import { MAX_CHAPTERS, readTimings } from '../_shared/timing.ts';
import { tooMuch } from '../_shared/limits.ts';

// deno-lint-ignore no-explicit-any
const list = (raw: unknown): any[] => (Array.isArray(raw) ? raw.slice(0, 600) : []);
const json = (body: unknown, status = 200) => Response.json(body, { status });

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
    if (!ctx.userClaims?.id) return json({ error: 'Sign in first' }, 401);
    const body = await req.json().catch(() => null);
    const texts: unknown = body?.chapters;
    if (!Array.isArray(texts) || texts.length > MAX_CHAPTERS)
      return json({ error: 'Send the captions' }, 400);
    const none = texts.map(() => null);
    const notes = body.notes ?? {};
    const starts = list(notes.starts).map((s) => (typeof s === 'number' ? s : null));
    if (!hasAI()) {
      console.warn('timing: no key for the model');
      return json({ timing: none, failed: true });
    }
    const enough = await tooMuch(ctx.userClaims.id, 'timing');
    if (enough) return enough;
    const read = await readTimings(
      {
        title: String(body.title ?? '').slice(0, 200),
        chapters: texts.map((text, i) => ({ start: starts[i] ?? null, text: String(text ?? '') })),
        recipe: String(notes.recipe ?? '').slice(0, 10_000),
        said: list(notes.cues)
          .map((c) => `${Number(c?.start)}: ${String(c?.text ?? '')}`)
          .join('\n')
          .slice(0, 20_000),
        seen: seenLines(list(notes.seen).flatMap((s) => seenFrom(s) ?? [])).slice(0, 20_000),
      },
      askAI,
    );
    const found = read.timing.filter(Boolean).length;
    console.log('timing', texts.length, 'steps', found, 'timed', read.wrong.join(', '));
    return json({ timing: read.timing, failed: read.failed });
  }),
};
