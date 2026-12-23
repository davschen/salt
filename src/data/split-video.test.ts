import type { Question } from '../../supabase/functions/_shared/ask';
import {
  splitLines,
  type SplitLine,
  type Video,
} from '../../supabase/functions/_shared/split-stream';
import { cuesFrom, hardCuts } from '../../supabase/functions/_shared/split-video';

const frames = Array.from({ length: 80 }, (_, i) => ({ time: i / 2, jpeg: 'AAAA' }));
const video = (of: Partial<Video> = {}): Video => ({
  ...{ frames, length: 40, title: '', cues: [], written: [], leftover: [], ...of },
});
const said = (q: Question) => q.parts.filter((p) => typeof p === 'string').join('\n');

/** Splits with these lines as the answer, and this as the second look's. */
async function split(of: Partial<Video>, answer: unknown[], review: unknown = {}) {
  const asked: Question[] = [];
  const got: SplitLine[] = [];
  const lines = async function* (q: Question) {
    asked.push(q);
    for (const l of answer) yield typeof l === 'string' ? l : JSON.stringify(l);
  };
  const ask = async (q: Question) => {
    asked.push(q);
    if (review instanceof Error) throw review;
    return JSON.stringify(review);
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
  const same = {
    each: [
      { step: 1, is: 'new', text: 'Crack and beat the eggs.' },
      { step: 2, is: 'same' },
      { step: 3, is: 'new' },
      { step: 4, is: 'new' },
    ],
  };

  it('settles how many there are before any shows, joining what is one stage', async () => {
    const { got, steps } = await split({}, answer, same);
    expect(got[0]).toEqual({ type: 'recipe', title: 'Omelette', description: 'A quick omelette.' });
    expect(steps.map((s) => [s.index, s.start, s.text])).toEqual([
      [0, 4, 'Crack and beat the eggs.'],
      [1, 20, 'Fry.'],
      [2, 30, 'Serve.'],
    ]);
    expect(steps[0].ingredients.map((i) => i.name)).toEqual(['eggs', 'salt']);
    // An estimate says so; what's written on screen doesn't.
    expect(steps[2].ingredients).toEqual([
      { qty: 2, unit: 'tbsp', name: 'cheese', guess: true },
      { qty: 1, unit: 'tsp', name: 'chives' },
    ]);
    expect(got.at(-1)).toEqual({ type: 'done', leftover: [], cuts: [] });
  });

  it('keeps the first look when the second fails or doesn’t add up', async () => {
    expect((await split({}, answer, new Error('busy'))).steps).toHaveLength(4);
    expect((await split({}, answer, { each: [{ step: 1, is: 'new' }] })).steps).toHaveLength(4);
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

describe('splitting by the steps you wrote', () => {
  const flour = { qty: 300, unit: 'g', name: 'flour' };
  const written = [
    { text: 'Mix.', ingredients: [flour] },
    { text: 'Bake.', ingredients: [] },
  ];

  it('gives each its place as it comes, without a second look or a change to your words', async () => {
    const { steps, asked } = await split({ written, title: 'Bread' }, [
      step(1, 3, 'Combine'),
      step(2, 20, 'Cook'),
      step(3, 30, 'Eat'),
    ]);
    expect(asked).toHaveLength(1);
    expect(steps.map((s) => [s.start, s.text, s.ingredients])).toEqual([
      [3, 'Mix.', [flour]],
      [20, 'Bake.', []],
    ]);
  });

  it('fails when one is missing', async () => {
    expect((await split({ written }, [step(1, 3, '')])).got.at(-1)).toEqual({ type: 'failed' });
  });

  it('says where you give another amount in the video, only if you really say it', async () => {
    const cues = [{ start: 3, end: 5, text: 'Now 250 grams of flour.' }];
    const differs = (qty: number) => ({ type: 'differs', number: 1, qty, unit: 'g' });
    const answer = [step(1, 3, ''), step(2, 20, '')];
    const heard = await split({ written, cues }, [...answer, differs(250)]);
    expect(said(heard.asked[0])).toContain('(3.0 to 5.0) Now 250 grams of flour.');
    expect(heard.got).toContainEqual({
      ...{ type: 'differs', step: 0, ingredient: 0, qty: 250, unit: 'g' },
    });
    const other = await split({ written, cues }, [...answer, differs(400)]);
    expect(other.got.some((l) => l.type === 'differs')).toBe(false);
  });

  it('puts listed ingredients on the steps they go in, and returns the rest', async () => {
    const salt = { qty: 1, unit: 'tsp', name: 'salt' };
    const { got, steps } = await split({ leftover: [flour, salt] }, [
      { ...step(1, 3, 'Mix.'), uses: [1] },
    ]);
    expect(steps[0].ingredients).toEqual([flour]);
    expect(got.at(-1)).toEqual({ type: 'done', leftover: [salt], cuts: [] });
  });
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
