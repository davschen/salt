// Splits a new recipe's video into steps (_shared/split-video.ts). POST { action, ... }:
//   split  { frames, length, title, written, leftover } → Split: from the phone's small frames,
//          so it doesn't wait for the upload.
//   listen { cues, length, steps, written, listed } → { steps, differs }: the steps again, checked
//          against the voiceover (from `hear`): where the intro ends, how many, words and amounts.
// Nothing the creator wrote or said is logged.
import { withSupabase } from 'npm:@supabase/server';

import { askAI, hasAI } from '../_shared/ai.ts';
import { cleanList } from '../_shared/read-recipe.ts';
import {
  listen,
  MAX_FRAMES,
  splitVideo,
  type Cue,
  type Frame,
  type SplitStep,
  type Written,
} from '../_shared/split-video.ts';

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
    try {
      if (body.action === 'listen') {
        const steps = stepsIn(body.steps).map((s): SplitStep => ({
          ...{ text: s.text, ingredients: s.ingredients, sure: s.sure !== false },
          start: isNumber(s.start) ? s.start : 0,
        }));
        const { steps: now, differs } = await listen(
          {
            ...{ steps, length: body.length },
            ...{ written: body.written === true, listed: body.listed === true },
          },
          cuesIn(body.cues),
          askAI,
        );
        return json({ steps: now, differs });
      }
      if (body.action !== 'split') return json({ error: 'Unknown action' }, 400);
      const frames: Frame[] = (Array.isArray(body.frames) ? body.frames : []).filter(
        (f: Partial<Frame> | null) =>
          isNumber(f?.time) && typeof f?.jpeg === 'string' && f.jpeg.length < 100_000,
      );
      if (!frames.length || frames.length > MAX_FRAMES)
        return json({ error: 'Send the video’s frames' }, 400);
      const began = Date.now();
      const split = await splitVideo(
        {
          ...{ frames, length: body.length, title: words(body.title, 100) },
          written: stepsIn(body.written).filter((w) => w.text.trim()),
          leftover: cleanList(body.leftover, null),
        },
        askAI,
      );
      console.log(
        'split',
        frames.length,
        'frames',
        split.steps.length,
        'steps',
        Date.now() - began,
      );
      return json(split);
    } catch (e) {
      console.error('split-video', body.action, (e as Error).message);
      return json({ error: 'Couldn’t split it' }, 502);
    }
  }),
};
