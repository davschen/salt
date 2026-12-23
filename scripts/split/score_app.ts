// See score_app.py. A cut counts when a step starts within 2 seconds of where it really does.
// Ingredients (ingredients.json: what goes in, by eye and ear, as patterns): how many of them were
// found, and how many names match none.
import { askAI, streamLines, type Question } from '../../supabase/functions/_shared/ai.ts';
import { splitter } from '../../supabase/functions/_shared/split-stream.ts';
import { listen, splitVideo, type Cue } from '../../supabase/functions/_shared/split-video.ts';

type Prepared = {
  length: number;
  frames: [number, string][];
  big: [number, string][];
  cues: Cue[];
};
const here = (name: string) => JSON.parse(Deno.readTextFileSync(new URL(name, import.meta.url)));
const videos: Record<string, Prepared> = JSON.parse(Deno.readTextFileSync('/tmp/prepared.json'));
const truth: Record<string, { title: string; steps: [number, string][] }> = here('truth.json');
const goesIn: Record<string, string[]> = here('ingredients.json');
const ROUNDS = 2;
const WAYS = ['plan, words beside', 'plan, words apart', 'no plan, words beside'];

const base64 = (path: string) => {
  let s = '';
  for (const b of Deno.readFileSync(path)) s += String.fromCharCode(b);
  return btoa(s);
};
const score = (real: number[], found: number[], placed: boolean) => {
  const left = [...found];
  const hits = real.filter((t, i) => {
    const at = placed ? i : left.findIndex((f) => Math.abs(f - t) <= 2);
    const ok = placed ? Math.abs((found[i] ?? -99) - t) <= 2 : at >= 0;
    if (ok && !placed) left.splice(at, 1);
    return ok && t > 0;
  }).length;
  return { hits, cuts: real.filter((t) => t > 0).length, off: found.length - real.length };
};
type Step = { start: number; text: string; ingredients: { name: string }[] };
type Row = ReturnType<typeof score> & {
  way: string;
  name: string;
  seconds: number;
  /** Until the first whole step could be shown. */
  first: number;
  right: number;
  all: number;
  wrong: string[];
  steps: Step[];
  answer: string;
};
const rows: Row[] = [];

/** Again when it's busy: an account's first days have low limits. */
async function patiently<T>(go: () => Promise<T>): Promise<T> {
  for (let tries = 0; ; tries++)
    try {
      return await go();
    } catch (e) {
      if (tries === 6) throw e;
      await new Promise((r) => setTimeout(r, 8000 * (tries + 1)));
    }
}

async function run({ name, recipe, way }: (typeof jobs)[number]) {
  const v = videos[name];
  const real = truth[name].steps.map(([t]) => t);
  const video = {
    frames: (way.includes('big') ? v.big : v.frames)
      .filter((_, i) => i % 2 === 0)
      .map(([time, path]) => ({ time, jpeg: base64(path) })),
    ...{ length: v.length, leftover: [], cues: v.cues, title: recipe ? truth[name].title : '' },
    written: recipe ? truth[name].steps.map(([, text]) => ({ text, ingredients: [] })) : [],
  };
  const got = await patiently(async () => {
    const began = Date.now();
    const since = () => (Date.now() - began) / 1000;
    if (way === 'passes') {
      const said: string[] = [];
      const ask = async (q: Question) => {
        said.push(await askAI(q));
        return said.at(-1)!;
      };
      const seen = await splitVideo({ ...video, cues: [] }, ask);
      const { steps } = await listen(
        { steps: seen.steps, written: recipe, listed: false, length: v.length },
        v.cues,
        ask,
      );
      return {
        steps: steps as Step[],
        first: since(),
        seconds: since(),
        answer: said.join('\n--\n'),
      };
    }
    const { question, line, end } = splitter(video, {
      plan: !way.startsWith('no plan'),
      inline: way.includes('beside'),
    });
    question.think = way === 'plan, thinking';
    const steps: Step[] = [];
    let starts: { start: number }[] = [];
    let first = 0;
    let answer = '';
    for await (const l of streamLines(question)) {
      answer += `${l}\n`;
      for (const said of line(l)) {
        if (said.type === 'plan') starts = said.starts;
        if (said.type === 'step') {
          first ||= since();
          steps.push({ start: starts[said.index].start, ...said });
        }
      }
    }
    if (end().type === 'failed') console.log('INCOMPLETE', name, way, answer.slice(0, 300));
    return { steps, first, seconds: since(), answer };
  });
  const names = got.steps.flatMap((s) => s.ingredients.map((i) => i.name.toLowerCase()));
  const patterns = goesIn[name].map((g) => new RegExp(g, 'i'));
  rows.push({
    ...{ way: `${recipe ? 'recipe' : 'none'}: ${way}`, name, ...got },
    ...score(
      real,
      got.steps.map((s) => s.start),
      recipe,
    ),
    right: patterns.filter((g) => names.some((n) => g.test(n))).length,
    all: patterns.length,
    wrong: names.filter((n) => !patterns.some((g) => g.test(n))),
  });
}
const jobs = Object.keys(videos).flatMap((name) =>
  WAYS.flatMap((way) =>
    [true, false].flatMap((recipe) =>
      Array.from({ length: ROUNDS }, () => ({ name, recipe, way })),
    ),
  ),
);
const queue = [...jobs];
await Promise.all(
  Array.from({ length: 5 }, async () => {
    for (let job = queue.shift(); job; job = queue.shift())
      await run(job).catch((e) => console.log('FAILED', job!.name, job!.way, e.message));
  }),
);
const middle = (n: number[]) => n.sort((a, b) => a - b)[n.length >> 1]?.toFixed(1);
for (const way of [...new Set(rows.map((r) => r.way))].sort()) {
  const mine = rows.filter((r) => r.way === way);
  const sum = (of: (r: Row) => number) => mine.reduce((n, r) => n + of(r), 0);
  const [hits, cuts] = [sum((r) => r.hits), sum((r) => r.cuts)];
  console.log(
    `${way.padEnd(23)} cuts ${hits}/${cuts} ${Math.round((100 * hits) / cuts)}% | count exact ${mine.filter((r) => !r.off).length}, within one ${mine.filter((r) => Math.abs(r.off) <= 1).length} of ${mine.length} | ingredients ${sum((r) => r.right)}/${sum((r) => r.all)}, wrong ${sum((r) => r.wrong.length)} | seconds ${middle(mine.map((r) => r.seconds))}, first step ${middle(mine.map((r) => r.first))}, slowest ${Math.max(...mine.map((r) => r.seconds)).toFixed(1)}`,
  );
}
for (const r of rows.filter((x) => x.way === 'none: plan'))
  console.log(
    `${r.name}: ${r.hits}/${r.cuts} (${r.off}) real ${truth[r.name].steps.map(([t]) => t)} found ${r.steps.map((s) => s.start)}`,
  );
Deno.writeTextFileSync(`${Deno.env.get('OUT')}/log.json`, JSON.stringify(rows, null, 1));
