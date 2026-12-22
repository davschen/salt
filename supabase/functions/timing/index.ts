// Reads each step's timing out of a recipe's captions, before it's published (cook mode task 4).
// POST { title, chapters: string[] } → { timing: (Timing | null)[] }, one per caption.
// Never an error the app has to handle: without the key, or if the model fails or takes too
// long, every step comes back null and the recipe publishes without timing.
import { withSupabase } from 'npm:@supabase/server';

import { MAX_CAPTION, MAX_CHAPTERS, PROMPT, readAnswer } from '../_shared/timing.ts';

const json = (body: unknown, status = 200) => Response.json(body, { status });

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
    if (!ctx.userClaims?.sub) return json({ error: 'Sign in first' }, 401);
    const body = await req.json().catch(() => null);
    const texts: unknown = body?.chapters;
    if (!Array.isArray(texts) || texts.length > MAX_CHAPTERS)
      return json({ error: 'Send the captions' }, 400);
    const none = texts.map(() => null);
    const key = Deno.env.get('DEEPSEEK_API_KEY');
    if (!key) {
      console.warn('timing: DEEPSEEK_API_KEY is not set');
      return json({ timing: none });
    }
    try {
      const answer = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(25_000),
        body: JSON.stringify({
          model: 'deepseek-flash',
          thinking: { type: 'disabled' },
          response_format: { type: 'json_object' },
          temperature: 0,
          max_tokens: 8000,
          messages: [
            { role: 'system', content: PROMPT },
            {
              role: 'user',
              content: JSON.stringify({
                title: String(body.title ?? '').slice(0, 200),
                chapters: texts.map((text, position) => ({
                  position,
                  text: String(text ?? '').slice(0, MAX_CAPTION),
                })),
              }),
            },
          ],
        }),
      });
      if (!answer.ok) throw new Error(`DeepSeek ${answer.status}`);
      const said = (await answer.json()).choices?.[0]?.message?.content;
      return json({ timing: readAnswer(String(said ?? ''), texts.length) });
    } catch (e) {
      console.error('timing', (e as Error).message);
      return json({ timing: none });
    }
  }),
};
