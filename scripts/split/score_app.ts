// See score_app.py. A cut counts when a step starts within 2 seconds of where it really does.
import { askAI, type Question } from '../../supabase/functions/_shared/ai.ts';
import { listen, splitVideo, type Cue } from '../../supabase/functions/_shared/split-video.ts';

type Prepared = {
  length: number;
  frames: [number, string][];
  cues: Cue[];
};
const videos: Record<string, Prepared> = JSON.parse(Deno.readTextFileSync('/tmp/prepared.json'));
const truth: Record<string, { title: string; steps: [number, string][] }> = JSON.parse(
  Deno.readTextFileSync(new URL('truth.json', import.meta.url)),
);
const ROUNDS = Number(Deno.env.get('ROUNDS') ?? 2);
const base64 = (path: string) => {
  let s = '';
  for (const b of Deno.readFileSync(path)) s += String.fromCharCode(b);
  return btoa(s);
};
const score = (real: number[], found: number[], placed: boolean) => {
  const left = [...found];
  const cuts = real.map((t, i) => [t, i]).filter(([t]) => t > 0);
  const hits = real.filter((t, i) => {
    const at = placed ? i : left.findIndex((f) => Math.abs(f - t) <= 2);
    const ok = placed ? Math.abs((found[i] ?? -99) - t) <= 2 : at >= 0;
    if (ok && !placed) left.splice(at, 1);
    return ok && t > 0;
  }).length;
  return { hits, cuts: cuts.length, off: found.length - real.length };
};
type Row = { name: string; stage: string; hits: number; cuts: number; off: number };
const table: Row[] = [];
const log: unknown[] = [];
const jobs = Object.keys(videos).flatMap((name) =>
  [false, true].flatMap((once) =>
    [true, false].flatMap((recipe) =>
      Array.from({ length: ROUNDS }, () => ({ name, recipe, once })),
    ),
  ),
);
async function run({ name, recipe, once }: (typeof jobs)[number]) {
  const v = videos[name];
  const real = truth[name].steps.map(([t]) => t);
  const frames = v.frames
    .filter((_, i) => i % 2 === 0)
    .map(([time, path]) => ({ time, jpeg: base64(path) }));
  const answers: string[] = [];
  const times: number[] = [];
  const ask = async (q: Question) => {
    for (let tries = 0; ; tries++) {
      const began = Date.now();
      try {
        const said = await askAI(q);
        times.push(Date.now() - began);
        answers.push(said);
        return said;
      } catch (e) {
        if (tries === 3) throw e;
        await new Promise((r) => setTimeout(r, 4000 * (tries + 1)));
      }
    }
  };
  const mode = `${once ? 'once ' : ''}${recipe ? 'recipe' : 'none'}`;
  const add = (stage: string, found: number[]) =>
    table.push({ name, stage: `${mode} ${stage}`, ...score(real, found, recipe) });
  try {
    const got = await splitVideo(
      {
        ...{
          frames,
          length: v.length,
          title: recipe ? truth[name].title : '',
          leftover: [],
          once,
          cues: once ? v.cues : [],
        },
        written: recipe ? truth[name].steps.map(([, text]) => ({ text, ingredients: [] })) : [],
      },
      ask,
    );
    if (!recipe) {
      const first = JSON.parse(answers[0].match(/\{[\s\S]*\}/)![0]);
      add(
        '1 first',
        first.steps.map((s: { start: number }) => s.start),
      );
    }
    add(
      '2 split',
      got.steps.map((s) => s.start),
    );
    if (once) {
      log.push({ name, mode, real, times, got, heard: got, answers });
      return;
    }
    const heard = await listen(
      {
        steps: got.steps,
        written: recipe,
        listed: false,
        length: v.length,
      },
      v.cues,
      ask,
    );
    add(
      '3 heard',
      heard.steps.map((s) => s.start),
    );
    log.push({ name, mode, real, times, got, heard, answers });
  } catch (e) {
    console.log('FAILED', name, mode, (e as Error).message);
  }
}
const queue = [...jobs];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) await run(job);
  }),
);
for (const stage of [...new Set(table.map((r) => r.stage))].sort()) {
  const mine = table.filter((r) => r.stage === stage);
  const sum = (k: 'hits' | 'cuts') => mine.reduce((n, r) => n + r[k], 0);
  console.log(
    `${stage.padEnd(16)} cuts ${sum('hits')}/${sum('cuts')} = ${Math.round((100 * sum('hits')) / sum('cuts'))}%  count exact ${mine.filter((r) => !r.off).length}, within one ${mine.filter((r) => Math.abs(r.off) <= 1).length} of ${mine.length}`,
  );
}
for (const name of Object.keys(videos)) {
  const said = (stage: string) =>
    table
      .filter((r) => r.name === name && r.stage === stage)
      .map((r) => `${r.hits}/${r.cuts}${r.off ? ` (${r.off > 0 ? '+' : ''}${r.off})` : ''}`)
      .join(' ');
  console.log(
    name.padEnd(12),
    ['recipe 2 split', 'recipe 3 heard', 'none 1 first', 'none 2 split', 'none 3 heard']
      .map((s) => `${s}: ${said(s)}`)
      .join(' | '),
  );
}
for (const mode of ['none', 'once none', 'recipe', 'once recipe']) {
  const waits = (log as { mode: string; times: number[] }[])
    .filter((x) => x.mode === mode)
    .map((x) => x.times.reduce((a, b) => a + b, 0));
  waits.sort((a, b) => a - b);
  console.log(
    mode,
    'seconds: middle',
    waits[waits.length >> 1] / 1000,
    'slowest',
    waits.at(-1)! / 1000,
  );
}
Deno.writeTextFileSync(`${Deno.env.get('OUT')}/log.json`, JSON.stringify(log, null, 1));
