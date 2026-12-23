// Makes the eight demo recipes just as the app would from a video picked on the phone and skipped
// past the paste, and posts them through the one-off demo-media function. Nothing is corrected.
// Run by split-test. What Salt made goes to firsts/<name>.json.
import { askAI, streamLines } from '../../supabase/functions/_shared/ai.ts';
import { lookQuestion, readLook, seenLines } from '../../supabase/functions/_shared/look.ts';
import { splitLines, type SplitLine } from '../../supabase/functions/_shared/split-stream.ts';
import type { Cue, Frame } from '../../supabase/functions/_shared/split-video.ts';
import { tighten } from '../../supabase/functions/_shared/tighten.ts';
import { PROMPT, readAnswer } from '../../supabase/functions/_shared/timing.ts';

const DEMOS: [name: string, by: string, file: string][] = [
  [
    'grilled-cheese',
    'The Food Shop',
    'The Best Way Of Making The Ultimate Grilled Cheese Sandwich.webm',
  ],
  [
    'pork-noodles',
    'Husband Cookbook',
    'Lao Gan Ma THE BEST - Spicy Pork Noodle Warms Your Winter - 上海辣肉面.webm',
  ],
  ['hollandaise', 'Serious Eats', 'The Food Lab - How To Make 1-Minute Hollandaise.webm'],
  ['eggplant-curry', 'Shaai Sattar', 'Maldivian Healthy Eggplant Curry - Maldives Recipes.webm'],
  [
    'mango-curry',
    'Shaai Sattar',
    'Maldivian Mango Curry Recipe - Traditional Food of the Maldives.webm',
  ],
  [
    'beef-kebabs',
    'Ayleen’s Food Hub',
    'How To Make Perfect Kenyan Beef Kebabs-- Beef Kebab Recipe- Restaurant Style Kenyan Kebab.webm',
  ],
  ['pork-jowl', 'Chef Epic', 'More DELICIOUS than BACON - How to cook PORK JOWL.webm'],
  [
    'squashed-potatoes',
    'Washington Square News',
    'Pan-fried Squashed Potatoes with Sunny Side Up Egg.webm',
  ],
];
const OUT = Deno.env.get('OUT')!;
const UA = 'salt-app-media/1.0 (https://github.com/davschen/salt)';
const FN = 'https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/demo-media';
await Deno.mkdir(`${OUT}/firsts`, { recursive: true });

async function sh(...c: string[]) {
  const r = await new Deno.Command(c[0], {
    args: c.slice(1),
    stdout: 'piped',
    stderr: 'piped',
  }).output();
  if (!r.success) throw new Error(`${c[0]}: ${new TextDecoder().decode(r.stderr).slice(-300)}`);
  return r.stdout;
}
const words = (b: Uint8Array) => new TextDecoder().decode(b).trim();
const base64 = (bytes: Uint8Array) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};
/** GitHub's word for who this is, good for a few minutes. */
async function whoami() {
  const r = await fetch(`${Deno.env.get('ACTIONS_ID_TOKEN_REQUEST_URL')}&audience=salt-demos`, {
    headers: { authorization: `Bearer ${Deno.env.get('ACTIONS_ID_TOKEN_REQUEST_TOKEN')}` },
  });
  return (await r.json()).value as string;
}
async function ask(what: string, body: BodyInit) {
  const r = await fetch(`${FN}?do=${what}`, {
    method: 'POST',
    headers: { 'x-github': await whoami() },
    body,
  });
  const said = await r.json();
  if (!r.ok) throw new Error(`${what} ${r.status}: ${said.error ?? said.message}`);
  return said;
}

async function pictures(
  file: string,
  name: string,
  scale: string,
  every: number,
): Promise<Frame[]> {
  const dir = await Deno.makeTempDir({ prefix: name });
  await sh(
    'ffmpeg',
    '-v',
    'error',
    '-i',
    file,
    '-vf',
    `fps=1/${every}:round=up,scale=${scale}`,
    '-q:v',
    '5',
    `${dir}/%05d.jpg`,
  );
  const files = [...Deno.readDirSync(dir)].map((f) => f.name).sort();
  return files.map((f, i) => ({ time: i * every, jpeg: base64(Deno.readFileSync(`${dir}/${f}`)) }));
}

async function make(name: string, file: string) {
  const duration = Number(
    words(
      await sh(
        'ffprobe',
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'csv=p=0',
        file,
      ),
    ),
  );
  // As read-frames.ts: one a second, further apart in a long video; looked at 15 at a time.
  const every = Math.max(1, duration / 360);
  const frames = await pictures(file, 'small', '200:-2', every);
  const big = await pictures(file, 'big', "'if(gt(iw,ih),850,-2)':'if(gt(iw,ih),-2,850)'", every);
  let cues: Cue[] = [];
  const sound = words(
    await sh(
      'ffprobe',
      '-v',
      'error',
      '-select_streams',
      'a',
      '-show_entries',
      'stream=index',
      '-of',
      'csv=p=0',
      file,
    ),
  );
  if (sound) {
    await sh(
      'ffmpeg',
      '-v',
      'error',
      '-y',
      '-i',
      file,
      '-vn',
      '-c:a',
      'copy',
      '-f',
      'adts',
      `/tmp/${name}.aac`,
    );
    cues = (await ask('hear', Deno.readFileSync(`/tmp/${name}.aac`))).cues;
  }
  const parts = Array.from({ length: Math.ceil(big.length / 15) }, (_, i) =>
    big.slice(i * 15, i * 15 + 15),
  );
  const look = async (p: Frame[]) => readLook(await askAI(lookQuestion(p)));
  const seen = (await Promise.all(parts.map((p) => look(p).catch(() => look(p))))).flat();

  type Step = Extract<SplitLine, { type: 'step' }>;
  const steps: Step[] = [];
  let [title, description, cuts, over] = ['', '', [] as number[], false];
  const video = { frames, length: duration, title: '', cues, seen, recipe: null };
  for await (const l of splitLines(video, { lines: streamLines, ask: askAI })) {
    if (l.type === 'recipe') ({ title, description } = l);
    if (l.type === 'step') steps.push(l);
    if (l.type === 'done') [cuts, over] = [l.cuts, true];
  }
  if (!over || !steps.length) throw new Error('The split was cut short');

  // As exact-cuts.ts.
  const were = [...(steps[0].start > 0 ? [0] : []), ...steps.map((s) => s.start)];
  const at = (t: number) =>
    sh(
      'ffmpeg',
      '-v',
      'error',
      '-ss',
      t.toFixed(3),
      '-i',
      file,
      '-frames:v',
      '1',
      '-vf',
      'scale=200:-2',
      '-q:v',
      '5',
      '-f',
      'image2pipe',
      '-c:v',
      'mjpeg',
      '-',
    );
  const exact = await tighten(were, frames, cues, cuts, (times) =>
    Promise.all(times.map(async (time) => ({ time, jpeg: base64(await at(time)) }))),
  );
  const intro = steps[0].start > 0;
  const starts = exact.slice(intro ? 1 : 0);

  const texts = [...(intro ? [''] : []), ...steps.map((s) => s.text)];
  const timing = readAnswer(
    await askAI({
      system: PROMPT,
      parts: [
        JSON.stringify({
          title,
          chapters: texts.map((text, position) => ({ position, start: exact[position], text })),
          ...{
            recipe: '',
            said: cues.map((c) => `${c.start}: ${c.text}`).join('\n'),
            seen: seenLines(seen),
          },
        }),
      ],
      ...{ maxTokens: 8000, timeout: 60_000, json: true },
    }).catch(() => ''),
    texts.length,
  );
  return {
    ...{ title, description, duration, intro, cues, seen },
    chapters: [
      ...(intro ? [{ start: 0, text: description || title, ingredients: [], timing: null }] : []),
      ...steps.map((s, i) => ({
        ...{ start: starts[i], text: s.text, ingredients: s.ingredients },
        timing: timing[i + (intro ? 1 : 0)],
      })),
    ],
  };
}

/** Mux's free plan holds 10 videos, and one place has to stay free for the owner's own. */
const HELD = ['pork-jowl'];
console.log('REMOVED', JSON.stringify(await ask('remove-old', '{}')));
const failed: string[] = [];
for (const [name, by, file] of DEMOS) {
  if (HELD.includes(name)) continue;
  try {
    const found = await (
      await fetch(
        `https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&prop=videoinfo&viprop=url|size|extmetadata&titles=${encodeURIComponent(`File:${file}`)}`,
        { headers: { 'user-agent': UA } },
      )
    ).json();
    const page = found.query.pages[0];
    if (!page.videoinfo) throw new Error('Not on Commons');
    const [{ url, extmetadata }] = page.videoinfo;
    const licence = extmetadata?.LicenseShortName?.value ?? '';
    if (!/^CC BY 3\.0/.test(licence)) throw new Error(`Its licence is ${licence}`);
    await sh('curl', '-sSL', '--fail', '--retry', '4', '-A', UA, '-o', `/tmp/${name}.src`, url);
    const mp4 = `/tmp/${name}.mp4`;
    await sh(
      'ffmpeg',
      '-v',
      'error',
      '-y',
      '-i',
      `/tmp/${name}.src`,
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '21',
      '-pix_fmt',
      'yuv420p',
      '-vf',
      "scale='min(1080,trunc(iw/2)*2)':-2",
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      mp4,
    );
    // What Salt made the first time, if it's here already.
    const first = new URL(`firsts/${name}.json`, import.meta.url);
    const had = await Deno.readTextFile(first).catch(() => null);
    const made: Awaited<ReturnType<typeof make>> = had ? JSON.parse(had) : await make(name, mp4);
    const credit = `Video: ${by}, CC BY 3.0 https://commons.wikimedia.org/?curid=${page.pageid}`;
    Deno.writeTextFileSync(
      `${OUT}/firsts/${name}.json`,
      JSON.stringify({ name, credit, ...made }, null, 1),
    );
    console.log(
      `\n== ${name}: ${made.title} (${made.duration.toFixed(0)} s, ${made.cues.length} sentences)\n${made.chapters.map((c) => `  ${c.start} ${c.text} | ${c.ingredients.map((i) => `${i.guess ? '~' : ''}${i.qty ?? ''} ${i.unit} ${i.name}`).join(', ')}`).join('\n')}`,
    );
    const upload = await ask('upload', '{}');
    const sent = await fetch(upload.url, {
      method: 'PUT',
      body: Deno.readFileSync(mp4),
      headers: { 'content-type': 'video/mp4' },
    });
    if (!sent.ok) throw new Error(`Mux ${sent.status}`);
    const { title, description, duration, intro, chapters } = made;
    const { id } = await ask(
      'post',
      JSON.stringify({
        uploadId: upload.id,
        recipe: { title, description, duration, intro, credit },
        chapters,
      }),
    );
    console.log('POSTED', name, id);
  } catch (e) {
    failed.push(name);
    console.log('FAILED', name, (e as Error).message);
  }
}
console.log('failed:', failed.join(', ') || 'none');
