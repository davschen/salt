// Is the salt or vinegar in food that keeps left empty? No free video of it turned up, so these are written out:
// what's said and what the pictures show, as the splitter gets them, with plain gray pictures.
import { askAI, streamLines } from '../../supabase/functions/_shared/ai.ts';
import { splitLines } from '../../supabase/functions/_shared/split-stream.ts';

type Case = { keeps: boolean; end: number; lines: [at: number, said: string, shows: string][] };
const CASES: Record<string, Case> = {
  sauerkraut: { keeps: true, end: 48, lines: [
    [0, 'This is how my grandma made sauerkraut.', 'A glass jar of sauerkraut on a table'],
    [6, 'Slice a head of white cabbage as thin as you can.', 'Hands slice a head of cabbage on a board'],
    [14, 'Put it in a big bowl and sprinkle over the salt.', 'A hand sprinkles white salt over shredded cabbage in a large bowl'],
    [21, "Massage it until it's swimming in its own juice.", 'Hands squeeze wet cabbage in the bowl'],
    [30, 'Add some caraway seeds and pack it tight into a jar.', 'Cabbage is pressed into a one-litre jar with a fist'],
    [39, 'Then leave it on the counter for three weeks.', 'The closed jar on a kitchen counter'],
  ] },
  kimchi_silent: { keeps: true, end: 50, lines: [
    [0, '', 'A plate of red kimchi'],
    [5, '', 'Napa cabbage is cut into quarters'],
    [12, '', 'Coarse salt is rubbed between the cabbage leaves'],
    [20, '', 'The cabbage is rinsed under the tap'],
    [26, '', 'Red pepper flakes, garlic, ginger and fish sauce are mixed to a paste in a bowl'],
    [35, '', 'Red paste is rubbed into the leaves with gloved hands'],
    [43, '', 'Kimchi is pressed into a fermenting crock and the lid goes on'],
  ] },
  canned_pickles: { keeps: true, end: 56, lines: [
    [0, 'These dill pickles stay good in the pantry all year.', 'A shelf full of jars of pickles'],
    [7, 'Pack your cucumbers into clean jars with garlic and dill.', 'Whole small cucumbers, garlic cloves and dill go into jars'],
    [17, 'For the brine, bring vinegar, water and salt to a boil.', 'Vinegar and salt go into a pot of water on the stove'],
    [27, 'Pour it over the cucumbers and wipe the rims.', 'Hot brine is ladled into the jars'],
    [36, 'Put the lids on and process them in boiling water for ten minutes.', 'Jars stand in a canner of boiling water'],
  ] },
  gravlax: { keeps: true, end: 44, lines: [
    [0, "Cure your own salmon, it's so easy.", 'Thin slices of cured salmon on a plate'],
    [6, 'Mix salt, sugar and lots of dill.', 'White salt, sugar and chopped dill are mixed in a bowl'],
    [14, 'Rub it all over a side of salmon.', 'The mix is rubbed onto a large salmon fillet'],
    [22, 'Wrap it up and leave it in the fridge for two days.', 'The wrapped salmon in a tray under a weight'],
    [32, 'Wipe it clean and slice it thin.', 'A knife slices the salmon thinly'],
  ] },
  bacon: { keeps: true, end: 40, lines: [
    [0, 'Homemade bacon.', 'Slices of bacon on a board'],
    [5, 'Rub the pork belly with salt, curing salt and brown sugar.', 'White and pink salt and sugar are rubbed onto a slab of pork belly'],
    [15, 'Bag it and leave it in the fridge for a week.', 'The pork belly in a sealed bag'],
    [24, 'Rinse it, then smoke it until it is done.', 'The pork belly hangs in a smoker'],
  ] },
  sauerkraut_said: { keeps: true, end: 40, lines: [
    [0, 'Sauerkraut needs two things.', 'A glass jar of sauerkraut'],
    [5, 'Slice a two pound cabbage thin.', 'Hands slice a head of cabbage'],
    [13, 'Add four teaspoons of salt and massage it.', 'Salt is sprinkled over shredded cabbage'],
    [24, 'Pack it into a jar and leave it for three weeks.', 'Cabbage is pressed into a jar'],
  ] },
  fridge_pickle: { keeps: false, end: 34, lines: [
    [0, 'Quick pickled onions for tacos tonight.', 'Pink onions on a taco'],
    [5, 'Slice a red onion.', 'A red onion is sliced'],
    [11, 'Stir vinegar, salt and sugar in a bowl.', 'Vinegar, salt and sugar are whisked in a small bowl'],
    [19, "Add the onion, and they're ready in twenty minutes.", 'Sliced onion goes into the bowl'],
  ] },
  soup: { keeps: false, end: 34, lines: [
    [0, 'My tomato soup.', 'A bowl of tomato soup'],
    [5, 'Fry an onion in butter.', 'Chopped onion sizzles in a pot'],
    [12, 'Add canned tomatoes, stock and salt.', 'Canned tomatoes and stock go into the pot, then salt'],
    [22, 'Blend it and finish with a splash of vinegar.', 'A stick blender in the pot, then vinegar is poured from a spoon'],
  ] },
};
const dir = await Deno.makeTempDir();
await new Deno.Command('ffmpeg', { args: ['-v', 'error', '-f', 'lavfi', '-i', 'color=gray:s=112x200:d=1', '-frames:v', '1', `${dir}/g.jpg`] }).output();
const gray = btoa(String.fromCharCode(...Deno.readFileSync(`${dir}/g.jpg`)));
const KEEP = /(?<!un)salt(?!ed)|vinegar|cure\b/i;
console.log('\nWRITTEN OUT');
const jobs = Object.keys(CASES).flatMap((name) => ['safe'].flatMap((way) => [1, 2, 3].map((n) => ({ name, way, n }))));
const said: string[] = [];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { name, way, n } = job;
    const c = CASES[name];
    const until = (i: number) => c.lines[i + 1]?.[0] ?? c.end;
    const video = {
      frames: Array.from({ length: c.end }, (_, time) => ({ time, jpeg: gray })),
      ...{ length: c.end, title: '', recipe: null },
      cues: c.lines.flatMap(([at, text], i) => (text ? [{ start: at + 0.4, end: until(i) - 0.6, text }] : [])),
      seen: c.lines.map(([at, , shows]) => ({ at, shows, text: '' })),
    };
    try {
      const all: string[] = [];
      let bad = 0;
      let size = '';
      const lines = async function* (q: Parameters<typeof streamLines>[0]) {
        for await (const l of streamLines(q)) {
          if (l.includes('"size"')) size = JSON.stringify(JSON.parse(l).keeps);
          yield l;
        }
      };
      // deno-lint-ignore no-explicit-any
      for await (const l of splitLines(video as any, { lines, ask: askAI }))
        if (l.type === 'step')
          for (const i of l.ingredients) {
            all.push(`${i.qty} ${i.unit} ${i.name}${i.guess ? '*' : ''}`);
            if (KEEP.test(i.name) && (i.qty === null) !== (c.keeps && name !== 'sauerkraut_said')) bad++;
          }
      if (!all.some((a) => KEEP.test(a))) bad++;
      said.push(`${name} ${way} ${n} ${bad ? 'WRONG' : 'right'}: ${all.join(' | ')} (keeps ${size})`);
    } catch (e) {
      said.push(`${name} ${way} ${n} FAILED ${(e as Error).message}`);
    }
  }
}));
for (const l of said.sort()) console.log(l);
