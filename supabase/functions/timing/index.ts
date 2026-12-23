// Reads each step's timing out of a recipe's captions, before it's published (cook mode task 4).
// POST { title, chapters: string[] } → { timing: (Timing | null)[] }, one per caption.
// Never an error the app has to handle: without the key, or if the model fails or takes too
// long, every step comes back null and the recipe publishes without timing.
import { withSupabase } from 'npm:@supabase/server';

import { askAI, hasAI } from '../_shared/ai.ts';
import { MAX_CAPTION, MAX_CHAPTERS, PROMPT, readAnswer } from '../_shared/timing.ts';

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
    if (!hasAI()) {
      console.warn('timing: no key for the model');
      return json({ timing: none });
    }
    try {
      const said = await askAI({
        system: PROMPT,
        parts: [
          JSON.stringify({
            title: String(body.title ?? '').slice(0, 200),
            chapters: texts.map((text, position) => ({
              position,
              text: String(text ?? '').slice(0, MAX_CAPTION),
            })),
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
