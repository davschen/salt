import type { Question } from '../../supabase/functions/_shared/ask';
import { readLook } from '../../supabase/functions/_shared/look';
import {
  splitLines,
  type SplitLine,
  type Video,
} from '../../supabase/functions/_shared/split-stream';
import { cuesFrom, hardCuts } from '../../supabase/functions/_shared/split-video';

const frames = Array.from({ length: 80 }, (_, i) => ({ time: i / 2, jpeg: 'AAAA' }));
const video = (of: Partial<Video> = {}): Video => ({
  ...{ frames, length: 40, title: '', cues: [], seen: [], recipe: null, ...of },
});
const said = (q: Question) => q.parts.filter((p) => typeof p === 'string').join('\n');

/** Splits with these lines as the answer, and this as where the pasted ingredients go. */
async function split(of: Partial<Video>, answer: unknown[], places: unknown = {}) {
  const asked: Question[] = [];
  const got: SplitLine[] = [];
  const lines = async function* (q: Question) {
    asked.push(q);
    for (const l of answer) yield typeof l === 'string' ? l : JSON.stringify(l);
  };
  const ask = async (q: Question) => {
    asked.push(q);
    return JSON.stringify(places);
  };
  for await (const l of splitLines(video(of), { lines, ask })) got.push(l);
  return { got, asked, steps: got.filter((l) => l.type === 'step') };
}
const step = (n: number, start: number, text: string, ...names: string[]) => ({
  ...{ type: 'step', step: n, start, sure: true, text },
  ingredients: names.map((name) => ({ name })),
});

describe('splitting without a written recipe', () => {
  const answer = [
    { type: 'recipe', title: 'Omelette', description: 'A quick omelette.' },
    step(1, 4, 'Crack the eggs.', 'eggs'),
    step(2, 7, 'Beat them.', 'salt'),
    step(3, 20, 'Fry.', 'butter'),
    {
      ...step(4, 30, 'Serve.'),
      ingredients: [
        { qty: 2, unit: 'tbsp', name: 'cheese' },
        { qty: 1, unit: 'tsp', name: 'chives', guess: false },
      ],
    },
  ];

  it('gives each step as it comes, amounts nobody gave as guesses', async () => {
    const { got, steps, asked } = await split({}, answer);
    expect(asked).toHaveLength(1);
    expect(got[0]).toEqual({ type: 'recipe', title: 'Omelette', description: 'A quick omelette.' });
    expect(steps.map((s) => [s.index, s.start, s.text])).toEqual([
      [0, 4, 'Crack the eggs.'],
      [1, 7, 'Beat them.'],
      [2, 20, 'Fry.'],
      [3, 30, 'Serve.'],
    ]);
    // An estimate says so; what's written on screen doesn't.
    expect(steps[3].ingredients).toEqual([
      { qty: 2, unit: 'tbsp', name: 'cheese', guess: true },
      { qty: 1, unit: 'tsp', name: 'chives' },
    ]);
    expect(got.at(-1)).toEqual({ type: 'done', leftover: [], cuts: [] });
  });

  it('says how many it feeds before the steps, when that makes sense', async () => {
    const size = (serves: unknown) => ({
      ...{ type: 'size', dish: 'a deep tray, full', finished: 38, portion: 'a square' },
      ...{ all: 'one tray', serves },
    });
    const { got, asked } = await split({}, [answer[0], size(8), ...answer.slice(1)]);
    expect(got[1]).toEqual({ type: 'serves', serves: 8 });
    expect(got[2]).toMatchObject({ type: 'step', index: 0 });
    expect(said(asked[0])).toContain('Never give the bottle, jar or packet');
    for (const odd of [0, 2.5, 500, null, 'a few']) {
      const { got: lines } = await split({}, [size(odd), ...answer.slice(1)]);
      expect(lines.some((l) => l.type === 'serves')).toBe(false);
    }
  });

  it('lists a food used again once, and more of it again', async () => {
    const more = (name: string, before: unknown, m?: unknown) => ({ name, before, more: m });
    const { steps } = await split({}, [
      step(1, 1, 'Chop.', 'shallot', 'Green herbs', 'salt'),
      { ...step(2, 8, 'Sear.', 'steak'), ingredients: [{ name: 'steak' }, { name: 'butter' }] },
      {
        ...step(3, 15, 'Make the sauce.'),
        ingredients: [
          // The same, a repeat that doesn't say, one under another name, more, and one that's wrong.
          ...[more('shallot', 1, false), { name: 'Chopped green herbs' }, more('the greens', 1)],
          ...[
            more('butter', 2, true),
            more('salt', 1, true),
            more('cream', 3),
            more('flaky salt', null),
          ],
        ],
      },
    ]);
    expect(steps.map((s) => s.ingredients.map((i) => i.name))).toEqual([
      ['shallot', 'Green herbs', 'salt'],
      ['steak', 'butter'],
      ['butter', 'salt', 'cream', 'flaky salt'],
    ]);
  });

  it('keeps the batter’s butter when the pan had some, though the answer doesn’t say it’s more', async () => {
    const used = async (...some: [qty: number | null, unit: string, name: string][]) => {
      const { steps } = await split(
        {},
        some.map(([qty, unit, name], i) => ({
          ...step(i + 1, i * 5, 'Do.'),
          ingredients: [{ qty, unit, name, before: null, more: false }],
        })),
      );
      return steps.map((s) => s.ingredients.map((i) => `${i.qty} ${i.unit}`.trim()).join());
    };
    const butter = 'unsalted butter';
    expect(await used([1, 'tbsp', butter], [8, 'tbsp', butter])).toEqual(['1 tbsp', '8 tbsp']);
    // A bread's starter, then its dough.
    expect(await used([0.33, 'cup', 'bread flour'], [2.5, 'cup', 'bread flour'])).toEqual([
      ...['0.33 cup', '2.5 cup'],
    ]);
    expect(await used([0.5, 'cup', butter], [1, 'tbsp', butter])).toEqual(['0.5 cup', '1 tbsp']);
    // The same food again: the same amount, in other words or units, or one that can't be compared.
    expect(await used([1, '', 'onion'], [1, '', 'chopped onion'])).toEqual(['1', '']);
    expect(await used([1, '', 'onion'], [1, 'cup', 'chopped onion'])).toEqual(['1', '']);
    expect(await used([0.25, 'cup', 'soy sauce'], [4, 'tbsp', 'soy sauce'])).toEqual([
      ...['0.25 cup', ''],
    ]);
    expect(await used([2, 'tbsp', 'sauce'], [null, '', 'sauce'])).toEqual(['2 tbsp', '']);
  });

  it('takes a number for a food’s amount only when it’s that food’s', async () => {
    const cues = [
      { start: 4, end: 9, text: 'Make a layer of cream, for 1 minute, with 2 cups milk.' },
    ];
    const of = (qty: number, unit: string, name: string) => ({ qty, unit, name, guess: true });
    const { steps } = await split({ cues }, [
      { ...step(1, 5, 'Do.'), ingredients: [of(1, 'tsp', 'cinnamon'), of(2, 'cup', 'milk')] },
    ]);
    expect(steps[0].ingredients.map((i) => i.guess ?? false)).toEqual([true, false]);
  });

  it('adds up a food that’s in one step twice', async () => {
    const slurry = { qty: 1, unit: 'tbsp', name: 'starch slurry', more: true };
    const { steps } = await split({}, [
      { ...step(1, 5, 'Do.'), ingredients: [slurry, slurry, { ...slurry, qty: 1, unit: 'cup' }] },
    ]);
    expect(steps[0].ingredients.map((i) => `${i.qty} ${i.unit}`)).toEqual(['2 tbsp', '1 cup']);
  });

  it('leaves out what nobody eats, like baking beads', async () => {
    const names = ['Baking beads', 'pie weights', 'foil', 'string beans', 'baking powder'];
    const { steps } = await split({}, [
      {
        ...step(1, 5, 'Do.'),
        ingredients: names.map((name) => ({ qty: 1, unit: 'cup', name, guess: true })),
      },
    ]);
    expect(steps[0].ingredients.map((i) => i.name)).toEqual(['string beans', 'baking powder']);
  });

  describe('food that keeps', () => {
    const cue = (text: string) => [{ start: 5, end: 9, text }];
    const amounts = async (of: Partial<Video>, keeps: unknown, qty: number, name = 'sea salt') => {
      const { steps } = await split(of, [
        { type: 'size', serves: 8, keeps },
        {
          ...step(1, 5, 'Salt it.'),
          ingredients: [
            { qty, unit: 'tsp', name, guess: false },
            { qty: 2, unit: 'lb', name: 'cabbage', guess: true },
          ],
        },
      ]);
      return steps[0].ingredients.map((i) => [i.qty, i.unit, i.name].join(' ').trim());
    };

    it('never guesses its salt, whatever the answer says', async () => {
      const cues = cue('Add the salt, and pack it in four jars.');
      expect(await amounts({ cues }, ['sea salt'], 4)).toEqual(['sea salt', '2 lb cabbage']);
      // Also when the answer names another, or in another language.
      expect(await amounts({}, ['vinegar'], 4)).toEqual(['sea salt', '2 lb cabbage']);
      expect(await amounts({}, ['塩'], 4, '塩')).toEqual(['塩', '2 lb cabbage']);
    });

    it('keeps the amount somebody says, writes on screen or pastes', async () => {
      const seen = (text: string) => [{ at: 5, text, shows: '' }];
      const cues = cue('Now four teaspoons of sea salt.');
      expect((await amounts({ cues }, ['sea salt'], 4))[0]).toBe('4 tsp sea salt');
      expect((await amounts({ cues }, ['sea salt'], 3))[0]).toBe('sea salt');
      expect((await amounts({ seen: seen('1 1/2 tsp') }, ['sea salt'], 1.5))[0]).toBe(
        '1.5 tsp sea salt',
      );
      expect((await amounts({ seen: seen('塩 小さじ2') }, ['塩'], 2, '塩'))[0]).toBe('2 tsp 塩');
      const recipe = { text: 'Cabbage, 4 tsp sea salt. Mix.', ingredients: [] };
      expect((await amounts({ recipe }, ['sea salt'], 4))[0]).toBe('4 tsp sea salt');
    });

    it('still guesses the salt in everything else', async () => {
      expect((await amounts({}, null, 1))[0]).toBe('1 tsp sea salt');
    });
  });

  it('puts steps in order, inside the video, and marks the ones it had to move', async () => {
    const { steps } = await split({}, [step(1, 10, 'Mix.'), step(2, 5, 'Bake.')]);
    expect(steps.map((s) => [s.start, s.sure])).toEqual([
      [10, true],
      [11, false],
    ]);
  });

  it('fails rather than make steps up from an answer it can’t read', async () => {
    expect((await split({}, ['Sorry!'])).got).toEqual([{ type: 'failed' }]);
  });
});

describe('when the cook talks', () => {
  const cues = [
    { start: 0, end: 5, text: 'Hey guys, today I’m making smash burgers.' },
    { start: 6, end: 9, text: 'Start by toasting your buns.' },
    { start: 14, end: 19, text: 'Now roll the beef into balls.' },
    { start: 25, end: 27, text: 'That’s how my dad did it.' },
  ];
  const told = (n: number, start: number, line: number | null) => ({
    ...step(n, start, 'Do.'),
    line,
  });
  const starts = async (kind: string, ...steps: unknown[]) =>
    (await split({ cues }, [{ type: 'voice', kind }, ...steps])).steps.map((s) => s.start);

  it('starts step 1 at the first instruction, whatever the pictures show', async () => {
    expect(await starts('recipe', told(1, 2, 2))).toEqual([5.7]);
    expect(await starts('recipe', told(1, 11, 2))).toEqual([5.7]);
  });

  it('starts a later step with its sentence when that begins just before its shot', async () => {
    // 15.5 is in the middle of it; 21 is after it; 13 is before it, in a pause.
    expect(await starts('recipe', told(1, 6, 2), told(2, 15.5, 3))).toEqual([5.7, 13.7]);
    expect(await starts('recipe', told(1, 6, 2), told(2, 21, 3))).toEqual([5.7, 21]);
    expect(await starts('recipe', told(1, 6, 2), told(2, 12, 3))).toEqual([5.7, 12]);
    expect(await starts('recipe', told(1, 6, 2), told(2, 26, null))).toEqual([5.7, 26]);
  });

  it('goes by the pictures when the voice gives no instructions', async () => {
    expect(await starts('other', told(1, 2, 2), told(2, 15.5, 3))).toEqual([2, 15.5]);
  });
});

describe('with a pasted recipe', () => {
  const flour = { qty: 300, unit: 'g', name: 'flour' };
  const recipe = { text: '300 g flour. Mix and bake.', ingredients: [flour] };
  const placed = { steps: [{ step: 1, uses: [{ item: 1 }] }] };
  const answer = [step(1, 3, 'Mix.', 'white powder'), step(2, 20, 'Bake.', 'butter')];

  it('makes as many steps as the video shows, with only the recipe’s ingredients on them', async () => {
    const { got, steps, asked } = await split({ recipe }, answer, placed);
    expect(said(asked[0])).toContain('300 g flour. Mix and bake.');
    expect(steps.map((s) => [s.start, s.text, s.ingredients])).toEqual([
      [3, 'Mix.', [flour]],
      [20, 'Bake.', []],
    ]);
    expect(got.at(-1)).toEqual({ type: 'done', leftover: [], cuts: [] });
  });

  it('sends no step before its ingredients are settled, and fails when they can’t be', async () => {
    expect((await split({ recipe }, answer, {})).got).toEqual([{ type: 'failed' }]);
  });

  it('says where you give another amount in the video, only if you really say it', async () => {
    const cues = [{ start: 3, end: 5, text: 'Now 250 grams of flour.' }];
    const differs = (qty: number) => ({ type: 'differs', number: 1, qty, unit: 'g' });
    const heard = await split({ recipe, cues }, [...answer, differs(250)], placed);
    expect(said(heard.asked[0])).toContain('(3.0 to 5.0) Now 250 grams of flour.');
    expect(heard.got).toContainEqual({
      ...{ type: 'differs', step: 0, ingredient: 0, qty: 250, unit: 'g' },
    });
    const other = await split({ recipe, cues }, [...answer, differs(400)], placed);
    expect(other.got.some((l) => l.type === 'differs')).toBe(false);
  });
});

it('takes an amount on screen as given, not as a guess', async () => {
  const seen = [{ at: 4, text: '250 g rice', shows: 'pours rice' }];
  const rice = {
    ...step(1, 4, 'Add the rice.'),
    ingredients: [{ qty: 250, unit: 'g', name: 'rice' }],
  };
  const { steps, asked } = await split({ seen }, [rice]);
  expect(said(asked[0])).toContain('4.0: on screen "250 g rice". pours rice');
  expect(steps[0].ingredients).toEqual([{ qty: 250, unit: 'g', name: 'rice' }]);
});

it('reads an amount written as a fraction or in quotes', async () => {
  const amounts = ['1/2', '1 1/2', '½', '0.5', 2, 'some'];
  const ingredients = amounts.map((qty, i) => ({
    qty,
    unit: 'cup',
    name: `food ${i}`,
    guess: true,
  }));
  const { steps } = await split({}, [{ ...step(1, 4, 'Mix.'), ingredients }]);
  expect(steps[0].ingredients.map((i) => i.qty)).toEqual([0.5, 1.5, 0.5, 0.5, 2, null]);
});

it('reads what a part of the video shows, a line at a time, and skips what it can’t use', () => {
  const lines = ['{"at":1,"text":" Mix  well ","shows":""}', 'Sure!', '{"at":2}', '{"text":"x"}'];
  expect(readLook(lines.join('\n'))).toEqual([{ at: 1, text: 'Mix well', shows: '' }]);
});

it('goes on without cuts when the pictures can’t be compared', () => {
  expect(hardCuts(frames)).toEqual([]);
});

it('makes sentences of words, by full stops and pauses', () => {
  const say = (from: number, text: string) =>
    text.split(' ').map((w, i) => ({ text: w, start: from + i, end: from + i + 0.9 }));
  const words = [
    ...say(1, 'This is hollandaise.'),
    ...say(19.5, 'Put 2 yolks in the jug'),
    ...say(30, 'and blend.'),
  ];
  expect(cuesFrom(words)).toEqual([
    { start: 1, end: 3.9, text: 'This is hollandaise.' },
    { start: 19.5, end: 25.4, text: 'Put 2 yolks in the jug' },
    { start: 30, end: 31.9, text: 'and blend.' },
  ]);
});
