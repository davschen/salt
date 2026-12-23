// Splits a new recipe's video into steps (_shared/split-stream.ts), from the phone's small frames
// and what `hear` heard, so it doesn't wait for the upload.
// POST { frames, length, title, written, leftover, cues } → a stream of SplitLine objects, one JSON
// object a line. The last is `done` or `failed`. Nothing the creator wrote or said is logged.
import { withSupabase } from 'npm:@supabase/server';

import { hasAI, streamLines } from '../_shared/ai.ts';
import { cleanList } from '../_shared/read-recipe.ts';
import { splitter, type SplitLine } from '../_shared/split-stream.ts';
import { MAX_FRAMES, type Cue, type Frame, type Written } from '../_shared/split-video.ts';

const json = (body: unknown, status = 200) => Response.json(body, { status });
const isNumber = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const words = (t: unknown, most: number) => (typeof t === 'string' ? t.slice(0, most) : '');
/** At most 40 steps, each with its words and ingredients. */
const stepsIn = (raw: unknown): (Written & Record<string, unknown>)[] =>
  (Array.isArray(raw) ? raw : []).slice(0, 40).map((s) => ({
    ...s,
    text: words(s?.text, 500),
    ingredients: cleanList(s?.ingredients, null, true),
  }));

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
    const body = await req.json().catch(() => ({}));
    if (!isNumber(body.length) || body.length <= 0) return json({ error: 'How long is it?' }, 400);
    const frames: Frame[] = (Array.isArray(body.frames) ? body.frames : []).filter(
      (f: Partial<Frame> | null) =>
        isNumber(f?.time) && typeof f?.jpeg === 'string' && f.jpeg.length < 100_000,
    );
    if (!frames.length || frames.length > MAX_FRAMES)
      return json({ error: 'Send the video’s frames' }, 400);

    const began = Date.now();
    const { question, line, end } = splitter({
      ...{ frames, length: body.length, title: words(body.title, 100) },
      written: stepsIn(body.written).filter((w) => w.text.trim()),
      leftover: cleanList(body.leftover, null),
      cues: cuesIn(body.cues),
    });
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
          for await (const said of streamLines(question))
            for (const l of line(said)) {
              if (l.type === 'step') {
                steps++;
                first ||= Date.now() - began;
              }
              send(l);
            }
          send(end());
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
