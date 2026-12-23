import type { Question } from '../../supabase/functions/_shared/ask';
import {
  cuesFrom,
  hardCuts,
  listen,
  splitVideo,
  type Video,
} from '../../supabase/functions/_shared/split-video';

/** Answers questions in turn, and keeps them. */
function model(...answers: unknown[]) {
  const asked: Question[] = [];
  const ask = async (q: Question) => {
    asked.push(q);
    return JSON.stringify(answers[asked.length - 1] ?? {});
  };
  return { ask, asked };
}
const said = (q: Question) => q.parts.filter((p) => typeof p === 'string').join('\n');
const frames = Array.from({ length: 80 }, (_, i) => ({ time: i / 2, jpeg: 'AAAA' }));
const video = (of: Partial<Video> = {}): Video => ({
  ...{ frames, length: 40, title: '', written: [], leftover: [], ...of },
});
const step = (text: string, ...names: string[]) => ({
  text,
  ingredients: names.map((name) => ({ qty: null, unit: '', name })),
});

describe('splitting from the pictures', () => {
  it('writes steps, names what goes in, and joins short ones that are one stage', async () => {
    const { ask } = model(
      {
        ...{ title: 'Omelette', description: 'A quick omelette.' },
        steps: [
          { start: 4, text: 'Crack the eggs.', sure: true, ingredients: [{ name: 'eggs' }] },
          { start: 7, text: 'Beat them.', sure: true, ingredients: [{ name: 'salt' }] },
          { start: 20, text: 'Fry.', sure: false, ingredients: [{ name: 'butter' }] },
          {
            ...{ start: 30, text: 'Serve.', sure: true },
            ingredients: [
              { qty: 2, unit: 'tbsp', name: 'cheese' },
              { qty: 1, unit: 'tsp', name: 'chives', guess: false },
            ],
          },
        ],
      },
      {
        each: [
          { step: 1, is: 'new', text: 'Crack and beat the eggs.' },
          { step: 2, is: 'same' },
          { step: 3, is: 'new' },
          { step: 4, is: 'new' },
        ],
      },
    );
    const got = await splitVideo(video(), ask);
    expect(got).toMatchObject({ title: 'Omelette', leftover: [] });
    expect(got.steps).toEqual([
      { ...step('Crack and beat the eggs.', 'eggs', 'salt'), start: 4, sure: true },
      { ...step('Fry.', 'butter'), start: 20, sure: false },
      {
        ...{ start: 30, text: 'Serve.', sure: true },
        // An amount it doesn't say it read is a guess.
        ingredients: [
          { qty: 2, unit: 'tbsp', name: 'cheese', guess: true },
          { qty: 1, unit: 'tsp', name: 'chives' },
        ],
      },
    ]);
  });

  it('places written steps without touching their words, and gives each one a place', async () => {
    const written = [step('Mix.', 'flour'), step('Rest.'), step('Bake.')];
    const { ask, asked } = model({ steps: [{ start: 5, sure: true }, {}, { start: 3 }] });
    const got = await splitVideo(video({ written, title: 'Bread' }), ask);
    expect(got.steps.map((s) => s.text)).toEqual(['Mix.', 'Rest.', 'Bake.']);
    expect(got.steps[0]).toMatchObject({ start: 5, sure: true, ...written[0] });
    expect(got.steps.map((s) => s.sure)).toEqual([true, false, false]);
    const starts = got.steps.map((s) => s.start);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
    expect(new Set(starts).size).toBe(3);
    // They have ingredients, so none are guessed.
    expect(said(asked[0])).not.toContain('"ingredients"');
  });

  it('puts listed ingredients on the steps it finds, amounts as written', async () => {
    const flour = { qty: 350, unit: 'g', name: 'bread flour' };
    const salt = { qty: 12.5, unit: 'g', name: 'salt' };
    const { ask } = model({
      steps: [
        { start: 0, text: 'Mix.', uses: [1] },
        { start: 20, text: 'Bake.', uses: [1, 9] },
      ],
    });
    const got = await splitVideo(video({ leftover: [flour, salt] }), ask);
    expect(got.steps.map((s) => s.ingredients)).toEqual([[flour], []]);
    expect(got.leftover).toEqual([salt]);
  });

  it('fails rather than make steps up from an answer it can’t read', async () => {
    await expect(splitVideo(video(), async () => 'Sorry!')).rejects.toThrow();
  });

  it('goes on without cuts when the pictures can’t be compared', () => {
    expect(hardCuts(frames)).toEqual([]);
  });
});

describe('listening to the voiceover', () => {
  const steps = [
    { ...step('Whisk yolks.', 'yolks'), start: 5, sure: true },
    { ...step('Blend.', 'butter'), start: 20, sure: true },
    { ...step('Pour.'), start: 30, sure: true },
  ];
  const say = (from: number, text: string) =>
    text.split(' ').map((w, i) => ({ text: w, start: from + i, end: from + i + 0.9 }));
  const cues = cuesFrom([
    ...say(1, 'This is hollandaise.'),
    ...say(19.5, 'Put 2 yolks in the jug'),
    ...say(30, 'and blend.'),
  ]);
  const how = { steps, written: false, listed: false, length: 40 };

  it('makes sentences of words, by full stops and pauses', () => {
    expect(cues).toEqual([
      { start: 1, end: 3.9, text: 'This is hollandaise.' },
      { start: 19.5, end: 25.4, text: 'Put 2 yolks in the jug' },
      { start: 30, end: 31.9, text: 'and blend.' },
    ]);
  });

  it('starts the first step where the instructing does, and drops what was only the intro', async () => {
    const { ask } = model({
      ...{ instructing: 19.5, follows: true },
      steps: [
        {
          ...{ of: [2, 3], text: 'Blend the yolks with butter.' },
          ingredients: [
            { qty: 2, unit: '', name: 'yolks' },
            { qty: 9, unit: 'tbsp', name: 'butter' },
          ],
        },
      ],
    });
    const got = await listen(how, cues, ask);
    expect(got.steps).toEqual([
      {
        ...{ start: 20, sure: true, of: [1, 2], text: 'Blend the yolks with butter.' },
        // Nobody says nine: a guess.
        ingredients: [
          { qty: 2, unit: '', name: 'yolks' },
          { qty: 9, unit: 'tbsp', name: 'butter', guess: true },
        ],
      },
    ]);
  });

  it('leaves the steps alone when the talk isn’t about them, or there is none', async () => {
    const alone = steps.map((s, i) => ({ ...s, of: [i] }));
    const { ask } = model({ instructing: null, follows: false, steps: [] });
    expect((await listen(how, cues, ask)).steps).toEqual(alone);
    const silent = jest.fn();
    expect((await listen(how, [], silent)).steps).toEqual(alone);
    expect(silent).not.toHaveBeenCalled();
  });

  it('keeps a written recipe, and only says where the video gives another amount', async () => {
    const written = [
      { ...steps[0], ingredients: [{ qty: 3, unit: '', name: 'yolks' }] },
      ...steps.slice(1),
    ];
    const { ask } = model({
      instructing: 1,
      differs: [
        { step: 1, ingredient: 1, qty: 2, unit: '' },
        { step: 1, ingredient: 1, qty: 7, unit: '' },
        { step: 2, ingredient: 1, qty: 2, unit: 'tbsp' },
      ],
    });
    const got = await listen({ ...how, steps: written, written: true, listed: true }, cues, ask);
    expect(got.steps.map((s) => s.text)).toEqual(steps.map((s) => s.text));
    expect(got.differs).toEqual([{ step: 0, ingredient: 0, qty: 2, unit: '' }]);
  });
});
