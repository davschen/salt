// See score_amounts.py. Every number is taken out of what's said and of the words on screen first, so all of
// it has to be guessed. Close is within 1.5 times the real amount, near within 2 times.
import { askAI, streamLines } from '../../supabase/functions/_shared/ai.ts';
import { lookQuestion, readLook, type Seen } from '../../supabase/functions/_shared/look.ts';
import { splitLines } from '../../supabase/functions/_shared/split-stream.ts';
import { cuesFrom, type Word } from '../../supabase/functions/_shared/split-video.ts';

type Real = [pattern: string, qty: number, unit: string, cup: number, each: number];
type Truth = { dish: string; serves: [number, number]; amounts: Real[] };
const truth: Record<string, Truth> = JSON.parse(
  Deno.readTextFileSync(new URL('amounts.json', import.meta.url)),
);
const videos: Record<string, { path: string; length: number; words: Word[] }> = JSON.parse(
  Deno.readTextFileSync('/tmp/amounts.json'),
);
const ROUNDS = 1;
const WAYS = (Deno.env.get('WAYS') ?? 'today').split(',');

const NUMBER =
  /(\d+([.,/⁄]\d+)?|[¼½¾⅓⅔⅛]|\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|half|quarters?|thirds?|couple|dozen|single|double)\b)/gi;
const UNIT =
  /\b(a |an |some )?(teaspoons?|tablespoons?|tsps?|tbsps?|cups?|ounces?|oz|pounds?|lbs?|grams?|pinch(es)?|dash(es)?|handfuls?|sticks?|servings?|serves|yields?)\b( of)?/gi;
const hidden = (t: string) =>
  t
    .replace(/[半一二三四五六七八九十百]+(?=\s*(個|缶|片|かけ|グラム|人|杯|本|枚|分|玉|つ))|(大さじ|小さじ)[半一二三四五六七八九十]?/g, 'some')
    .replace(NUMBER, 'some').replace(UNIT, 'some').replace(/some C\b\.?/g, 'some').replace(/(some[\s-]*)+/g, 'some ').trim();

const base64 = (path: string) => {
  let s = '';
  for (const b of Deno.readFileSync(path)) s += String.fromCharCode(b);
  return btoa(s);
};
async function pictures(path: string, vf: string, q: string) {
  const dir = await Deno.makeTempDir();
  await new Deno.Command('ffmpeg', {
    args: ['-v', 'error', '-i', path, '-vf', vf, '-q:v', q, `${dir}/%04d.jpg`],
  }).output();
  return [...Deno.readDirSync(dir)]
    .map((f) => f.name)
    .sort()
    .map((f, time) => ({ time, jpeg: base64(`${dir}/${f}`) }));
}
async function patiently<T>(go: () => Promise<T>): Promise<T> {
  for (let tries = 0; ; tries++)
    try {
      return await go();
    } catch (e) {
      if (tries === 5) throw e;
      await new Promise((r) => setTimeout(r, 6000 * (tries + 1)));
    }
}
/** What's asked about a video, looked at again for every round; the versions share a round's look. */
const prepare = async (name: string, v: (typeof videos)[string]) => {
      const big = await pictures(v.path, "fps=1:round=up,scale='if(gt(iw,ih),850,-2)':'if(gt(iw,ih),-2,850)'", '6');
      const parts = Array.from({ length: Math.ceil(big.length / 15) }, (_, i) => big.slice(i * 15, i * 15 + 15));
      const seen = (
        await Promise.all(parts.map((p) => patiently(() => askAI(lookQuestion(p)).then(readLook))))
      ).flat();
      const numbered = (t: number) => {
        const now = seen.findLast((s) => s.at <= t + 0.5);
        return Boolean(now && /\d/.test(now.text) && t - now.at < 8);
      };
      console.log(`\n${name}, as the maker says it: ${v.words.map((w) => w.text).join(' ')}\n  on screen: ${JSON.stringify([...new Set(seen.map((x) => x.text))])}`);
      const written = seen.map((s) => s.text).filter((t) => /\d/.test(t));
      const kept = (await pictures(v.path, 'fps=1:round=up,scale=200:-2', '3')).filter((f) => !numbered(f.time));
      console.log(`${name}: ${kept.length} pictures without a number, ${v.length.toFixed(0)} s, ${v.words.length} words. With numbers on screen: ${JSON.stringify([...new Set(written)].slice(0, 12))}`);
      return {
          // Not the pictures with a number on them either.
          ...{ frames: kept, length: v.length, title: '', recipe: null },
          cues: cuesFrom(v.words).map((c) => ({ ...c, text: hidden(c.text) })),
          seen: seen.map((s): Seen => ({
            ...{ ...s, text: hidden(s.text) },
            shows: /\d/.test(s.text) ? hidden(s.shows) : s.shows,
          })),
        };
};
const ready = new Map<string, Awaited<ReturnType<typeof prepare>>[]>();
for (const [name, v] of Object.entries(videos))
  ready.set(name, await Promise.all(Array.from({ length: ROUNDS }, () => prepare(name, v))));

const CUPS: Record<string, number> = { cup: 1, tbsp: 1 / 16, tsp: 1 / 48, ml: 1 / 240, l: 4.2 };
const GRAMS: Record<string, number> = { g: 1, kg: 1000, oz: 28.35, lb: 453.6, pinch: 0.4, dash: 0.6, clove: 4, stick: 113, can: 400, handful: 25, bunch: 60 };
/** In grams; null when it can't be told. */
const grams = (qty: number, unit: string, cup: number, each: number) =>
  unit in CUPS ? qty * CUPS[unit] * cup : unit in GRAMS ? qty * GRAMS[unit] : each ? qty * each : null;

type Guess = { name: string; what: string; real: string; times: number | null; said: string; salt: boolean };
type Row = { way: string; name: string; guesses: Guess[]; missing: number; serves: number | null; size: string; first: number; seconds: number; steps: number };
const rows: Row[] = [];
/** Everything it answered, to try a change on without asking again. */
const lists: string[] = [];
const answers: { way: string; name: string; round: number; raw: string[] }[] = [];
const jobs = WAYS.flatMap((way) => [...ready.keys()].flatMap((name) => Array.from({ length: ROUNDS }, (_, round) => ({ way, name, round }))));
async function run({ way, name, round }: (typeof jobs)[number]) {
  const row = await patiently(async () => {
    const began = Date.now();
    let first = 0;
    let [serves, size]: [number | null, string] = [null, ''];
    const all: { name: string; qty: number | null; unit: string }[] = [];
    let steps = 0;
    const raw: string[] = [];
    const lines = async function* (q: Parameters<typeof streamLines>[0]) {
      for await (const l of streamLines(q)) {
        raw.push(l);
        if (l.includes('"size"')) size = l;
        yield l;
      }
    };
    // deno-lint-ignore no-explicit-any
    for await (const said of splitLines(ready.get(name)![round] as any, { lines, ask: askAI }, way as any)) {
      // deno-lint-ignore no-explicit-any
      if ((said as any).type === 'serves') serves = (said as any).serves;
      if (said.type !== 'step') continue;
      first ||= (Date.now() - began) / 1000;
      steps++;
      all.push(...said.ingredients);
    }
    if (!steps) throw new Error('no steps');
    return { raw, all, first, serves, size, steps, seconds: (Date.now() - began) / 1000 };
  });
  const guesses: Guess[] = [];
  let missing = 0;
  for (const [pattern, qty, unit, cup, each] of truth[name].amounts) {
    const mine = row.all.filter((i) => new RegExp(`^(?!.*(black pepper|peppercorn))(${pattern})|^(?!.*(black pepper|peppercorn)).*(${pattern})`, 'i').test(i.name));
    if (!mine.length) {
      missing++;
      continue;
    }
    const got = mine.map((i) => (i.qty === null ? null : grams(i.qty, i.unit, cup, each)));
    const sum = got.some((g) => g === null) ? null : got.reduce((a, b) => a! + b!, 0)!;
    guesses.push({
      ...{ name, what: pattern, salt: pattern.endsWith('salt'), real: `${qty} ${unit}` },
      times: sum && sum / grams(qty, unit, cup, each)!,
      said: mine.map((i) => `${i.qty} ${i.unit} ${i.name}`).join(' + '),
    });
  }
  answers.push({ way, name, round, raw: row.raw });
  lists.push(`${name} ${way} ${round + 1}, serves ${row.serves}: ${row.all.map((i) => `${i.qty} ${i.unit} ${i.name}`).join(' | ')}`);
  rows.push({ way, name, guesses, missing, ...row, steps: row.steps });
}
const queue = [...jobs];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let job = queue.shift(); job; job = queue.shift())
      await run(job).catch((e) => console.log('FAILED', job!.name, job!.way, e.message));
  }),
);
const within = (g: Guess, n: number) => g.times !== null && g.times <= n && g.times >= 1 / n;
const middle = (n: number[]) => n.sort((a, b) => a - b)[n.length >> 1];
console.log('LISTS');
for (const l of lists.sort()) console.log(l);
console.log('RESULTS');
for (const name of [...ready.keys(), null]) {
  console.log(`\n${name ? truth[name].dish : 'All four'}`);
  for (const way of WAYS) {
    const mine = rows.filter((r) => r.way === way && (!name || r.name === name));
    const guesses = mine.flatMap((r) => r.guesses);
    const say = (list: Guess[]) => `${list.filter((g) => within(g, 1.5)).length} close, ${list.filter((g) => within(g, 2)).length} near of ${list.length}`;
    const off = (r: Row) => Math.abs((r.serves ?? 4) - truth[r.name].serves[0]);
    console.log(
      `  ${way.padEnd(10)} amounts ${say(guesses.filter((g) => !g.salt))} | salt ${say(guesses.filter((g) => g.salt))} | not listed ${mine.reduce((n, r) => n + r.missing, 0)} | serves within 2: ${mine.filter((r) => off(r) <= 2).length} of ${mine.length}${name ? ` (real ${truth[name].serves[0]}, said ${mine.map((r) => r.serves ?? '4 always')})` : ''} | first step ${middle(mine.map((r) => r.first))?.toFixed(1)} s, all ${middle(mine.map((r) => r.seconds))?.toFixed(1)} s`,
    );
  }
}
for (const way of WAYS)
  for (const name of ready.keys()) {
    const mine = rows.filter((r) => r.way === way && r.name === name);
    console.log(`\n${way} ${name}, real serves ${truth[name].serves}, guessed ${mine.map((r) => r.serves)}, steps ${mine.map((r) => r.steps)}`);
    for (const s of new Set(mine.map((r) => r.size).filter(Boolean))) console.log('  ', s);
    for (const [pattern] of truth[name].amounts) {
      const g = mine.flatMap((r) => r.guesses.filter((x) => x.what === pattern));
      console.log(`  ${pattern} (${g[0]?.real}): ${g.map((x) => `${x.said} [${x.times?.toFixed(2) ?? '?'}]`).join('; ')}`);
    }
  }
Deno.writeTextFileSync(`${Deno.env.get('OUT')}/amounts.json`, JSON.stringify(rows, null, 1));

Deno.writeTextFileSync(`${Deno.env.get('OUT')}/answers.json`, JSON.stringify(answers));

await import('./score_safe.ts');
