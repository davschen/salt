// Splits a new recipe's video into steps (_shared/split-stream.ts), from the phone's small frames
// and what `hear` heard and `look` saw, so it doesn't wait for the upload.
// POST { frames, length, title, cues, seen, recipe } → a stream of SplitLine objects, one JSON
// object a line. The last is `done` or `failed`. Nothing the creator wrote or said is logged.
import { withSupabase } from 'npm:@supabase/server@1.10.0';

import { askAI, hasAI, streamLines } from '../_shared/ai.ts';
import { seenFrom } from '../_shared/look.ts';
import { cleanList, MAX_RECIPE } from '../_shared/read-recipe.ts';
import { splitLines, type SplitLine } from '../_shared/split-stream.ts';
import { MAX_FRAMES, type Cue, type Frame } from '../_shared/split-video.ts';
import { tooMuch } from '../_shared/limits.ts';
import { asked } from '../_shared/pictures.ts';
import { tooLong } from '../_shared/longest.ts';

const json = (body: unknown, status = 200) => Response.json(body, { status });
const isNumber = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const words = (t: unknown, most: number) => (typeof t === 'string' ? t.slice(0, most) : '');
/** What the creator pasted, and its ingredients. */
const recipeIn = (raw: Record<string, unknown> | null | undefined) =>
  typeof raw?.text === 'string' && raw.text.trim()
    ? { text: raw.text.slice(0, MAX_RECIPE), ingredients: cleanList(raw.ingredients, null) }
    : null;

/** Lines of the voiceover, as `hear` gave them. */
const cuesIn = (raw: unknown): Cue[] =>
  (Array.isArray(raw) ? raw : [])
    .slice(0, 2000)
    .filter((c) => isNumber(c?.start) && isNumber(c?.end) && typeof c?.text === 'string')
    .map(({ start, end, text }) => ({ start, end, text }));

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
    if (!ctx.userClaims?.id) return json({ error: 'Sign in first' }, 401);
    if (!hasAI()) return json({ error: 'Not available' }, 503);
    const body = await asked(req);
    if (!isNumber(body.length) || body.length <= 0) return json({ error: 'How long is it?' }, 400);
    if (tooLong(body.length)) return json({ error: 'Too long' }, 413);
    const frames: Frame[] = (Array.isArray(body.frames) ? body.frames : []).filter(
      (f: Partial<Frame> | null) =>
        isNumber(f?.time) && typeof f?.jpeg === 'string' && f.jpeg.length < 100_000,
    );
    if (!frames.length || frames.length > MAX_FRAMES)
      return json({ error: 'Send the video’s frames' }, 400);

    const enough = await tooMuch(ctx.userClaims.id, 'split');
    if (enough) return enough;
    const began = Date.now();
    const video = {
      ...{ frames, length: body.length, title: words(body.title, 100) },
      cues: cuesIn(body.cues),
      seen: (Array.isArray(body.seen) ? body.seen : [])
        .slice(0, 600)
        .flatMap((s: unknown) => seenFrom(s) ?? []),
      recipe: recipeIn(body.recipe as Record<string, unknown> | null),
    };
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (said: SplitLine) => {
          try {
            controller.enqueue(encoder.encode(`${JSON.stringify(said)}\n`));
          } catch {
            // They've left; nobody's reading.
          }
        };
        let first = 0;
        let steps = 0;
        try {
          for await (const said of splitLines(video, { lines: streamLines, ask: askAI })) {
            if (said.type === 'step') {
              steps++;
              first ||= Date.now() - began;
            }
            send(said);
          }
          const all = Date.now() - began;
          console.log('split', frames.length, 'frames', steps, 'steps, first', first, 'all', all);
        } catch (e) {
          console.error('split-video', (e as Error).message);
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
