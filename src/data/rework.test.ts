import { mergeWords, splitWords } from '../../supabase/functions/_shared/rework';

const says = (answer: unknown) => async () => JSON.stringify(answer);

it('merges words only when no number is lost or made up', async () => {
  const two = ['Fry for 5 minutes.', 'Rest 10 minutes.'];
  const good = 'Fry for 5 minutes, then rest for 10.';
  expect(await mergeWords(two, says({ text: good }))).toBe(good);
  expect(await mergeWords(two, says({ text: 'Fry for 5 minutes, then rest.' }))).toBe('');
  expect(await mergeWords(two, says({ text: 'Fry 5 minutes, rest 10, serves 4.' }))).toBe('');
  expect(await mergeWords(two, async () => 'Sorry')).toBe('');
});

describe('splitting', () => {
  const step = {
    ...{ frames: [{ time: 1, jpeg: 'x' }], from: 0, at: 5, to: 10, text: 'Mix and fry.' },
    cues: [{ start: 6, end: 8, text: 'Fry in 2 tablespoons of oil.' }],
    seen: [],
    ingredients: ['eggs', 'salt', 'pepper'].map((name) => ({ qty: null, unit: '', name })),
    before: ['Potatoes'],
  };

  it('puts every ingredient in one half, and marks amounts nobody said', async () => {
    const halves = await splitWords(
      step,
      says({
        parts: [
          { text: 'Mix.', uses: [1, 2], new: [{ qty: null, unit: '', name: 'Eggs' }] },
          {
            ...{ text: 'Fry.', uses: [2, 3] },
            new: [
              { qty: 2, unit: 'tbsp', name: 'oil' },
              { qty: 1, unit: 'tsp', name: 'butter' },
              // Listed at an earlier step.
              { qty: 2, unit: '', name: 'chopped potatoes' },
            ],
          },
        ],
      }),
    );
    expect(halves).toEqual([
      { text: 'Mix.', kept: [0, 1], added: [] },
      {
        ...{ text: 'Fry.', kept: [2] },
        added: [
          { qty: 2, unit: 'tbsp', name: 'oil' },
          { qty: 1, unit: 'tsp', name: 'butter', guess: true },
        ],
      },
    ]);
  });

  it('gives nothing when a half has no words', async () => {
    expect(await splitWords(step, says({ parts: [{ text: 'Mix.' }, {}] }))).toBeNull();
  });
});
