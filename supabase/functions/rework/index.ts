// Writes a step of a new recipe again (_shared/rework.ts).
// POST { merge: [text, text] } → { text }, '' if it's better left as it was
// POST { place: Placing } → { placed }: a pasted recipe's ingredients on the steps; null if it can't
// POST { split: { frames, cues, from, at, to, text, ingredients } } → { halves }, null likewise
// Nothing the creator wrote or said is logged.
import { withSupabase } from 'npm:@supabase/server@1.10.0';

import { askAI, hasAI } from '../_shared/ai.ts';
import { seenFrom } from '../_shared/look.ts';
import { cleanList } from '../_shared/read-recipe.ts';
import { placeIngredients, placingFrom } from '../_shared/place.ts';
import { mergeWords, splitWords } from '../_shared/rework.ts';
import type { Cue, Frame } from '../_shared/split-video.ts';
import { tooMuch } from '../_shared/limits.ts';

/** The phone sends fewer. */
const MOST = 60;
const json = (body: unknown, status = 200) => Response.json(body, { status });
const isNumber = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const words = (t: unknown) => (typeof t === 'string' ? t.slice(0, 500) : '');
const list = (raw: unknown) => (Array.isArray(raw) ? raw : []);

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
    if (!ctx.userClaims?.id) return json({ error: 'Sign in first' }, 401);
    if (!hasAI()) return json({ error: 'Not available' }, 503);
    const enough = await tooMuch(ctx.userClaims.id, 'rework');
    if (enough) return enough;
    const { merge, split, place } = await req.json().catch(() => ({}));
    const began = Date.now();
    try {
      if (merge) {
        const texts = list(merge).map(words);
        if (texts.length !== 2 || !texts.every((t) => t.trim()))
          return json({ error: 'Send two steps' }, 400);
        const text = await mergeWords(texts, askAI);
        console.log('merge', Boolean(text), Date.now() - began);
        return json({ text });
      }
      if (place) {
        const placing = placingFrom(place);
        if (!placing) return json({ error: 'Send steps and ingredients' }, 400);
        const placed = await placeIngredients(placing, askAI);
        const { length } = placing.ingredients;
        console.log('place', length, Boolean(placed), Date.now() - began);
        return json({ placed, count: length });
      }
      const { from, at, to } = split ?? {};
      if (!isNumber(from) || !isNumber(at) || !isNumber(to) || !(from < at && at < to))
        return json({ error: 'Which part?' }, 400);
      const frames = list(split.frames).filter(
        (f: Partial<Frame> | null) =>
          isNumber(f?.time) && typeof f?.jpeg === 'string' && f.jpeg.length < 100_000,
      ) as Frame[];
      if (!frames.length || frames.length > MOST) return json({ error: 'Send its frames' }, 400);
      const cues = list(split.cues)
        .slice(0, 200)
        .filter((c) => isNumber(c?.start) && isNumber(c?.end) && typeof c?.text === 'string')
        .map(({ start, end, text }: Cue) => ({ start, end, text }));
      const seen = list(split.seen)
        .slice(0, 600)
        .flatMap((s) => seenFrom(s) ?? []);
      const ingredients = cleanList(split.ingredients, null, true);
      const halves = await splitWords(
        {
          ...{ frames, cues, seen, from, at, to, ingredients, text: words(split.text) },
          before: list(split.before)
            .slice(0, 100)
            .map((n) => words(n).slice(0, 80))
            .filter(Boolean),
        },
        askAI,
      );
      console.log('split', frames.length, 'frames', Boolean(halves), Date.now() - began);
      return json({ halves, count: ingredients.length });
    } catch (e) {
      console.error('rework', (e as Error).message);
      return json({ error: 'Try again' }, 502);
    }
  }),
};
