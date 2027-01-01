// See score_app.py. A cut counts when a step starts within 2 seconds of where it really does.
// Ingredients (ingredients.json: what goes in, by eye and ear, as patterns): how many of them were
// found, and how many names match none.
import { times, used } from './together.ts';
import { askAI, streamLines } from '../../supabase/functions/_shared/ai.ts';
import { lookQuestion, readLook, type Seen } from '../../supabase/functions/_shared/look.ts';
import { splitLines } from '../../supabase/functions/_shared/split-stream.ts';
import { cuesFrom, type Cue, type Word } from '../../supabase/functions/_shared/split-video.ts';

type Prepared = {
  length: number;
  frames: [number, string][];
  words: Word[];
  cues: Cue[];
};
const here = (name: string) => JSON.parse(Deno.readTextFileSync(new URL(name, import.meta.url)));
const videos: Record<string, Prepared> = JSON.parse(
  Deno.readTextFileSync('/tmp/prepared/all.json'),
);
type At = number | [from: number, to: number];
const truth: Record<string, { title: string; talks?: true; skip?: true; steps: [At, string][] }> =
  here('truth.json');
const off = (real: At, found = -99) => {
  const [from, to] = [real].flat() as number[];
  return Math.max(0, from - found, found - (to ?? from));
};
const early = (real: At) => ([real].flat() as number[])[0];
for (const v of Object.values(videos)) v.cues = cuesFrom(v.words);
Deno.writeTextFileSync(
  `${Deno.env.get('OUT')}/cues.json`,
  JSON.stringify(Object.fromEntries(Object.entries(videos).map(([n, v]) => [n, v.cues])), null, 1),
);
const goesIn: Record<string, string[]> = here('ingredients.json');
const ROUNDS = Number(Deno.env.get('ROUNDS') ?? 5);
/** Names for what's being compared; `run` says what each does. */
const WAYS = ['app'];

const base64 = (path: string) => {
  let s = '';
  for (const b of Deno.readFileSync(path)) s += String.fromCharCode(b);
  return btoa(s);
};
const score = (real: At[], found: number[], placed: boolean) => {
  const left = [...found];
  const hits = real.filter((t, i) => {
    const at = placed ? i : left.findIndex((f) => off(t, f) <= 2);
    const ok = placed ? off(t, found[i]) <= 2 : at >= 0;
    if (ok && !placed) left.splice(at, 1);
    return ok && early(t) > 0;
  }).length;
  return { hits, cuts: real.filter((t) => early(t) > 0).length, off: found.length - real.length };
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

/** What a video shows, from pictures big enough to read, as the phone sends them. */
const looks = new Map<string, Promise<Seen[]>>();
export const lookAt = (file: string, length: number) => {
  if (!looks.has(file))
    looks.set(
      file,
      (async () => {
        const dir = await Deno.makeTempDir();
        await new Deno.Command('ffmpeg', {
          args: ['-v', 'error', '-i', file, '-t', String(length), '-vf']
            .concat(["fps=1:round=up,scale='if(gt(iw,ih),850,-2)':'if(gt(iw,ih),-2,850)'"])
            .concat(['-q:v', '6', `${dir}/%04d.jpg`]),
        }).output();
        const all = [...Deno.readDirSync(dir)]
          .map((f) => f.name)
          .sort()
          .map((f, time) => ({ time, jpeg: base64(`${dir}/${f}`) }));
        const parts = Array.from({ length: Math.ceil(all.length / 15) }, (_, i) =>
          all.slice(i * 15, i * 15 + 15),
        );
        const seen = await Promise.all(
          parts.map((p) => patiently(() => askAI(lookQuestion(p)).then(readLook))),
        );
        return seen.flat();
      })(),
    );
  return looks.get(file)!;
};

async function run({ name, recipe, way }: (typeof jobs)[number]) {
  const v = videos[name];
  const real = truth[name].steps.map(([t]) => t);
  const video = {
    frames: v.frames
      .filter((_, i) => i % 2 === 0)
      .map(([time, path]) => ({ time, jpeg: base64(path) })),
    ...{ length: v.length, cues: v.cues, title: recipe ? truth[name].title : '' },
    seen: await lookAt(`/tmp/videos/${name}.mp4`, v.length),
    recipe: recipe
      ? { text: truth[name].steps.map(([, text]) => text).join('\n'), ingredients: [] }
      : null,
  };
  const got = await patiently(async () => {
    const began = Date.now();
    const since = () => (Date.now() - began) / 1000;
    const steps: Step[] = [];
    let first = 0;
    let answer = '';
    let ended = '';
    const lines = async function* (q: Parameters<typeof streamLines>[0]) {
      for await (const l of streamLines(q)) {
        answer += `${l}\n`;
        yield l;
      }
    };
    for await (const said of splitLines(video, { lines, ask: askAI })) {
      ended = said.type;
      if (said.type !== 'step') continue;
      first ||= since();
      steps.push(said);
    }
    if (ended !== 'done') console.log('INCOMPLETE', name, way, answer.slice(0, 300));
    return { steps, first, seconds: since(), answer };
  });
  const names = got.steps.flatMap((s) => s.ingredients.map((i) => i.name.toLowerCase()));
  const patterns = goesIn[name].map((g) => new RegExp(g, 'i'));
  rows.push({
    ...{ way: `${recipe ? 'recipe' : 'none'}: ${way}`, name, ...got },
    ...score(
      real,
      got.steps.map((s) => s.start),
      false,
    ),
    right: patterns.filter((g) => names.some((n) => g.test(n))).length,
    all: patterns.length,
    wrong: names.filter((n) => !patterns.some((g) => g.test(n))),
  });
}
/** What the answers said about foods used again, and whether they stayed on the list. */
function again(r: Row & { answer?: string }) {
  for (const l of (r.answer ?? '').split('\n')) {
    try {
      const s = JSON.parse(l);
      for (const i of s.type === 'step' ? s.ingredients : [])
        if (i.before || i.more)
          console.log(
            'AGAIN',
            r.name,
            s.step,
            i.qty,
            i.unit,
            i.name,
            'from',
            i.before,
            i.more ? 'MORE' : 'same',
            '|',
            s.text,
          );
    } catch {
      // Not a line of the answer.
    }
  }
  const seen = r.steps.flatMap((s) => s.ingredients.map((i) => i.name));
  const twice = seen.filter((n, k) => seen.indexOf(n) !== k);
  if (twice.length) console.log('TWICE', r.name, twice.join(', '));
}
const names = Object.keys(videos).filter((n) => !truth[n].skip);
const jobs = names.filter((n) => videos[n].cues.length).flatMap((name) =>
  WAYS.flatMap((way) =>
    [true, false].flatMap((recipe) =>
      Array.from({ length: ROUNDS }, () => ({ name, recipe, way })),
    ),
  ),
);
const queue = [...jobs];
const done = rows.push.bind(rows);
rows.push = (...more) => (more.forEach(again), done(...more));
await Promise.all(
  Array.from({ length: 5 }, async () => {
    for (let job = queue.shift(); job; job = queue.shift())
      await run(job).catch((e) => console.log('FAILED', job!.name, job!.way, e.message));
  }),
);
/** Opens in the middle of a sentence (one that went on for over a third of a second). */
const inside = (r: Row) =>
  r.steps.filter((s) =>
    videos[r.name].cues.some((c) => s.start > c.start + 0.35 && s.start < c.end - 0.35),
  ).length;
const middle = (n: number[]) => n.sort((a, b) => a - b)[n.length >> 1]?.toFixed(1);
for (const talks of [true, false])
  for (const way of [...new Set(rows.map((r) => r.way))].sort()) {
    const mine = rows.filter((r) => r.way === way && Boolean(truth[r.name].talks) === talks);
    const firsts = mine.filter(
      (r) => off(truth[r.name].steps[0][0], r.steps[0]?.start) <= 0.5,
    ).length;
    const sum = (of: (r: Row) => number) => mine.reduce((n, r) => n + of(r), 0);
    const [hits, cuts] = [sum((r) => r.hits), sum((r) => r.cuts)];
    console.log(
      `${`${talks ? 'talking' : 'silent'}, ${way}`.padEnd(24)} cuts ${hits}/${cuts} ${Math.round((100 * hits) / cuts)}% | step 1 within half a second ${firsts}, starts inside a sentence ${talks ? sum(inside) : '-'} | count exact ${mine.filter((r) => !r.off).length}, within one ${mine.filter((r) => Math.abs(r.off) <= 1).length} of ${mine.length} | ingredients ${sum((r) => r.right)}/${sum((r) => r.all)}, wrong ${sum((r) => r.wrong.length)} | seconds ${middle(mine.map((r) => r.seconds))}, first step ${middle(mine.map((r) => r.first))}, slowest ${Math.max(...mine.map((r) => r.seconds)).toFixed(1)}`,
    );
  }
for (const r of rows.filter((x) => x.way === 'none: app'))
  console.log(
    `${r.name}: ${r.hits}/${r.cuts} (${r.off}) real ${truth[r.name].steps.map(([t]) => t)} found ${r.steps.map((s) => s.start)}`,
  );
// Silent videos with the recipe written on screen, read by eye.
for (const { name, url, keep } of here('silent.json') as {
  name: string;
  url: string;
  keep: number;
}[]) {
  const file = `/tmp/${name}.src`;
  await new Deno.Command('curl', {
    args: [
      '-sSL',
      '--retry',
      '4',
      '-A',
      'salt-app-media/1.0 (https://github.com/davschen/salt)',
      '-o',
      file,
      url,
    ],
  }).output();
  const seen = await lookAt(file, keep);
  console.log(`\n== ${name}\n${seen.map((l) => `  ${l.at} [${l.text}] ${l.shows}`).join('\n')}`);
  const dir = await Deno.makeTempDir();
  await new Deno.Command('ffmpeg', {
    args: [
      '-v',
      'error',
      '-i',
      file,
      '-t',
      String(keep),
      '-vf',
      'fps=1:round=up,scale=200:-2',
      `${dir}/%04d.jpg`,
    ],
  }).output();
  const frames = [...Deno.readDirSync(dir)]
    .map((f) => f.name)
    .sort()
    .map((f, time) => ({ time, jpeg: base64(`${dir}/${f}`) }));
  const pasted = name === 'chicken' && {
    text: 'Crispy chicken cutlets\n2 chicken thighs, 1 tbsp soy sauce, 1 tsp chicken powder, 1 tsp sesame oil, 1 egg white, 100 g potato starch, chili powder\nMarinate the chicken for 3 hours. Coat and deep fry until golden.',
    ingredients: [
      { qty: 2, unit: '', name: 'chicken thighs' },
      { qty: 1, unit: 'tbsp', name: 'soy sauce' },
      { qty: 1, unit: 'tsp', name: 'chicken powder' },
      { qty: 1, unit: 'tsp', name: 'sesame oil' },
      { qty: 1, unit: '', name: 'egg white' },
      { qty: 100, unit: 'g', name: 'potato starch' },
      { qty: null, unit: '', name: 'chili powder' },
    ],
  };
  for (const recipe of pasted ? [null, pasted] : [null]) {
    const video = { frames, length: frames.length, title: '', cues: [], seen, recipe };
    const began = Date.now();
    console.log(recipe ? '-- with a short caption' : '-- steps');
    for await (const l of splitLines(video, { lines: streamLines, ask: askAI }))
      if (l.type === 'step')
        console.log(
          `  ${l.start} ${l.text} | ${l.ingredients.map((i) => `${i.guess ? '~' : ''}${i.qty ?? ''} ${i.unit} ${i.name}`).join(', ')}`,
        );
    console.log(`  ${Date.now() - began} ms`);
  }
}
Deno.writeTextFileSync(`${Deno.env.get('OUT')}/log.json`, JSON.stringify(rows, null, 1));
// Only Together's are counted, to say what a video costs there.
if (used.asked) console.log('asked of Together', used, 'videos split', rows.length);

const mid = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log('SERVER', times.length, 'first step', mid(times.map((t) => t.first)), 'whole', mid(times.map((t) => t.total)), JSON.stringify(times));
