// Tries `rework` on the test videos: merges two neighbours that belong to the recipe, and splits
// what was one step of two at their real cut. Read the answers by eye. Run by split-test.
import { askAI } from '../../supabase/functions/_shared/ai.ts';
import { mergeWords, splitWords } from '../../supabase/functions/_shared/rework.ts';
import type { Cue } from '../../supabase/functions/_shared/split-video.ts';

type Prepared = { length: number; frames: [number, string][]; cues: Cue[] };
const videos: Record<string, Prepared> = JSON.parse(
  Deno.readTextFileSync('/tmp/prepared/all.json'),
);
const truth: Record<string, { steps: [number, string][] }> = JSON.parse(
  Deno.readTextFileSync(new URL('truth.json', import.meta.url)),
);
const base64 = (path: string) => {
  let s = '';
  for (const b of Deno.readFileSync(path)) s += String.fromCharCode(b);
  return btoa(s);
};
const out: string[] = [];
await Promise.all(
  Object.entries(videos).map(async ([name, v]) => {
    const { steps } = truth[name];
    const i = Math.max(0, Math.floor(steps.length / 2) - 1);
    if (!steps[i + 1]) return;
    const [[from, one], [at, two]] = [steps[i], steps[i + 1]];
    const to = steps[i + 2]?.[0] ?? v.length;
    let began = Date.now();
    const text = await mergeWords([one, two], askAI).catch((e) => `FAILED ${e.message}`);
    const mergeMs = Date.now() - began;
    began = Date.now();
    const inside = v.frames.filter(([t], k) => k % 2 === 0 && t >= from && t < to);
    const every = Math.ceil(inside.length / 40);
    const halves = await splitWords(
      {
        ...{ from, at, to, cues: v.cues, ingredients: [], before: [], text: text || `${one} ${two}` },
        frames: inside
          .filter((_, k) => k % every === 0)
          .map(([time, path]) => ({ time, jpeg: base64(path) })),
      },
      askAI,
    ).catch((e) => `FAILED ${e.message}`);
    out.push(
      `${name}\n  1: ${one}\n  2: ${two}\n  merged (${mergeMs} ms): ${text}\n  split (${Date.now() - began} ms): ${JSON.stringify(halves)}`,
    );
  }),
);
console.log(out.join('\n'));
