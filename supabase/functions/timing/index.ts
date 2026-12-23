// Reads each step's timing out of a recipe's captions, before it's published (cook mode task 4).
// POST { title, chapters: string[], notes?: { recipe, starts, cues, seen } } → { timing: (Timing | null)[] }, one per caption.
// Never an error the app has to handle: without the key, or if the model fails or takes too
// long, every step comes back null and the recipe publishes without timing.
import { withSupabase } from 'npm:@supabase/server';

import { askAI, hasAI } from '../_shared/ai.ts';
import { seenFrom, seenLines } from '../_shared/look.ts';
import { MAX_CAPTION, MAX_CHAPTERS, PROMPT, readAnswer } from '../_shared/timing.ts';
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
      return json({ timing: none });
    }
    const enough = await tooMuch(ctx.userClaims.id, 'timing');
    if (enough) return enough;
    try {
      const said = await askAI({
        system: PROMPT,
        parts: [
          JSON.stringify({
            title: String(body.title ?? '').slice(0, 200),
            chapters: texts.map((text, position) => ({
              ...{ position, start: starts[position] ?? null },
              text: String(text ?? '').slice(0, MAX_CAPTION),
            })),
            recipe: String(notes.recipe ?? '').slice(0, 10_000),
            said: list(notes.cues)
              .map((c) => `${Number(c?.start)}: ${String(c?.text ?? '')}`)
              .join('\n')
              .slice(0, 20_000),
            seen: seenLines(list(notes.seen).flatMap((s) => seenFrom(s) ?? [])).slice(0, 20_000),
          }),
        ],
        ...{ maxTokens: 8000, timeout: 25_000, json: true },
      });
      return json({ timing: readAnswer(said, texts.length) });
    } catch (e) {
      console.error('timing', (e as Error).message);
      return json({ timing: none });
    }
  }),
};
