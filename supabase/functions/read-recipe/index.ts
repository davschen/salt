// Reads a pasted recipe (rough notes, a caption) into a title, steps and ingredients.
// POST { text } → a stream of RecipeLine objects, one JSON object a line (_shared/read-recipe.ts).
// The last line is `done`, `not-recipe` or `failed`. The text is never logged.
import { withSupabase } from 'npm:@supabase/server@1.10.0';

import { hasAI, streamLines } from '../_shared/ai.ts';
import { MAX_RECIPE, PROMPT, recipeReader, wrap, type RecipeLine } from '../_shared/read-recipe.ts';
import { tooMuch } from '../_shared/limits.ts';

const json = (body: unknown, status = 200) => Response.json(body, { status });

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
    if (!ctx.userClaims?.id) return json({ error: 'Sign in first' }, 401);
    const body = await req.json().catch(() => null);
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    if (!text) return json({ error: 'Send the recipe' }, 400);
    if (text.length > MAX_RECIPE) return json({ error: 'That’s too long' }, 413);
    if (!hasAI()) return json({ error: 'Not available' }, 503);

    const enough = await tooMuch(ctx.userClaims.id, 'recipe');
    if (enough) return enough;
    const encoder = new TextEncoder();
    const reader = recipeReader(text);
    const stream = new ReadableStream({
      async start(controller) {
        const send = (line: RecipeLine) => {
          try {
            controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
          } catch {
            // They've left; nobody's reading.
          }
        };
        try {
          const lines = streamLines({
            ...{ system: PROMPT, parts: [wrap(text)], maxTokens: 6000, timeout: 60_000 },
          });
          for await (const said of lines) {
            const line = reader.line(said);
            if (line) send(line);
          }
          send(reader.end());
        } catch (e) {
          console.error('read-recipe', (e as Error).message);
          send({ type: 'failed' });
        }
        try {
          controller.close();
        } catch {
          // Already closed by them leaving.
        }
      },
    });
    return new Response(stream, {
      headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' },
    });
  }),
};
