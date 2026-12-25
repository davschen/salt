import { tighten as old } from '../../supabase/functions/_shared/tighten-old.ts';
import { hardCuts } from '../../supabase/functions/_shared/split-video.ts';
// How exact the cuts are: first whether the marked answers (truth.json) sit on a real shot change,
// then starts Salt gave in earlier runs (starts.json), as they were and after `tighten`.
import { exactly, tighten } from '../../supabase/functions/_shared/tighten.ts';
import {
  difference,
  tinyOf,
  cuesFrom,
  type Word,
  type Frame,
} from '../../supabase/functions/_shared/split-video.ts';

type Prepared = { length: number; frames: [number, string][]; words: Word[] };
const here = (n: string) => JSON.parse(Deno.readTextFileSync(new URL(n, import.meta.url)));
const videos: Record<string, Prepared> = JSON.parse(
  Deno.readTextFileSync('/tmp/prepared/all.json'),
);
const truth: Record<string, { talks?: boolean; steps: [number, string][] }> = here('truth.json');
const runs: { name: string; way: string; starts: number[] }[] = here('starts.json');
const base64 = (bytes: Uint8Array) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};
const cache = new Map<string, Promise<Frame | null>>();
const frameAt = (name: string, time: number) => {
  const t = time.toFixed(3);
  const key = `${name}@${t}`;
  if (!cache.has(key))
    cache.set(
      key,
      new Deno.Command('ffmpeg', {
        args: ['-v', 'error', '-ss', t, '-i', `/tmp/videos/${name}.mp4`]
          .concat(['-frames:v', '1', '-vf', 'scale=200:-2', '-q:v', '3'])
          .concat(['-f', 'image2pipe', '-c:v', 'mjpeg', '-']),
      })
        .output()
        .then(({ stdout }) => (stdout.length ? { time, jpeg: base64(stdout) } : null)),
    );
  return cache.get(key)!;
};

console.log(
  'MARKED ANSWERS: time, the biggest change within 1 s and how big (0.3 and up is a cut)',
);
// The workflow keeps the pictures between runs, not always the videos.
const got = await new Deno.Command('/usr/bin/python3', {
  args: [
    '-c',
    'import os\nfrom videos import VIDEOS, fetch\nos.makedirs("/tmp/videos", exist_ok=True)\nfor n in VIDEOS: fetch(n, "/tmp/videos")',
  ],
  cwd: new URL('.', import.meta.url).pathname,
}).output();
if (!got.success) console.log(new TextDecoder().decode(got.stderr).slice(-500));
const exact: Record<string, number[]> = {};
for (const name of Object.keys(videos)) {
  const said: string[] = [];
  exact[name] = [];
  for (const [at] of truth[name].steps) {
    const t = [at].flat()[0];
    if (!t) {
      exact[name].push(0);
      continue;
    }
    const times = Array.from({ length: 41 }, (_, i) => t - 1 + i * 0.05).filter((x) => x > 0);
    const f = (await Promise.all(times.map((x) => frameAt(name, x)))).filter((x) => x !== null);
    if (f.length < 2) {
      console.log('NO PICTURES', name, t);
      exact[name].push(t);
      continue;
    }
    const change = f
      .slice(1)
      .map((b, i) => ({ at: b.time, d: difference(tinyOf(f[i]), tinyOf(b)) }));
    const top = change.reduce((a, b) => (b.d > a.d ? b : a));
    exact[name].push(top.d >= 0.25 ? Math.round(top.at * 100) / 100 : t);
    said.push(`${t}>${top.at.toFixed(2)}(${top.d.toFixed(2)})`);
  }
  console.log(name, said.join(' '));
}

const within = (real: number[], found: number[], most: number) => {
  const left = [...found];
  return real.filter((t) => {
    if (!t) return false;
    const at = left.findIndex((x) => Math.abs(x - t) <= most);
    if (at >= 0) left.splice(at, 1);
    return at >= 0;
  }).length;
};
const found: Record<string, number[]> = {};
const sums: Record<string, number[]> = {};
const by: Record<string, number> = {};
const worse: string[] = [];
const talkedOver: string[] = [];
let voiced = 0;
let atSentence = 0;
let overBefore = 0;

for (const run of runs) {
  const v = videos[run.name];
  if (!v || !run.starts.length) continue;
  const frames = v.frames
    .filter((_, i) => i % 2 === 0)
    .map(([time, path]) => ({ time, jpeg: base64(Deno.readFileSync(path)) }));
  const cues = cuesFrom(v.words);
  const cuts = (found[run.name] ??= await exactly(frames, (times) =>
    Promise.all(times.map((t) => frameAt(run.name, t))),
  ));
  const placed = tighten(run.starts, cues, cuts);
  const after = placed.map((p) => p.at);
  const before = await old(run.starts, frames, cues, hardCuts(frames), (times) => Promise.all(times.map((t) => frameAt(run.name, t))));
  const oldOver = truth[run.name].talks ? before.filter((at) => at && cues.some((c) => c.start < at - 0.35 && c.end > at + 0.3)).length : 0;
  overBefore += oldOver;
  const real = exact[run.name];
  const kind = truth[run.name].talks ? 'talking' : 'silent';
  const row = (sums[`${kind}, ${run.way}`] ??= [0, 0, 0, 0, 0, 0, 0]);
  row[0] += real.filter((t) => t > 0).length;
  [2, 0.5, 0.2].forEach((most, i) => {
    row[1 + i * 2] += within(real, before, most);
    row[2 + i * 2] += within(real, after, most);
  });
  after.forEach((at, i) => {
    const off = (x: number) => Math.min(...real.map((t) => Math.abs(t - x)));
    if (off(at) > off(before[i]) + 0.2 && off(before[i]) < 2)
      worse.push(`${run.name} ${before[i]}>${at} real ${real.join(',')}`);
    if (kind === 'silent' || !at) return;
    const w = cues.find((c) => c.start - run.starts[i] > -0.05 && c.start - run.starts[i] < 0.35);
    if (w) atSentence++;
    voiced++;
    by[placed[i].by ?? 'stayed'] = (by[placed[i].by ?? 'stayed'] ?? 0) + 1;
    // The sentence that began before this step, still being said when it starts.
    const over = cues.find((c) => c.start < at - 0.35 && c.end > at + 0.3);
    if (over)
      talkedOver.push(`${run.name} ${at} (${placed[i].by}): ${(over.end - at).toFixed(2)} s left`);
  });
}
for (const [way, [all, ...n]] of Object.entries(sums).sort()) {
  const p = (x: number) => `${x} ${Math.round((100 * x) / all)}%`;
  console.log(
    `${way}: of ${all} | within 2 s ${p(n[0])} > ${p(n[1])} | 0.5 s ${p(n[2])} > ${p(n[3])} | 0.2 s ${p(n[4])} > ${p(n[5])}`,
  );
}
console.log(`Talking, ${voiced} starts, ${atSentence} of them at a sentence: ${JSON.stringify(by)}`);
const times = (list: string[]) =>
  [...new Set(list)].map((l) => `${list.filter((x) => x === l).length}x ${l}`).join('\n');
console.log(`THE LAST SENTENCE STILL GOING, ${talkedOver.length}\n${times(talkedOver)}`);
console.log(`WORSE, ${worse.length}\n${times(worse)}`);

console.log('Still going, before:', overBefore);
for (const [n, v] of Object.entries(videos)) console.log(n, 'sentences', cuesFrom(v.words).length, 'cuts', JSON.stringify(found[n]), 'real', JSON.stringify(exact[n]));
