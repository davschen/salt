/// <reference types="jest" />
import {
  placeIngredients,
  placingFrom,
  readPlaces,
  type Placing,
} from '../../supabase/functions/_shared/place';

const item = (qty: number | null, unit: string, name: string) => ({ qty, unit, name });
const step = (text: string) => ({ text, ingredients: [] });
const placing = (of: Partial<Placing> = {}): Placing => ({
  recipe: '6 tbsp butter, 1 onion',
  ingredients: [item(6, 'tbsp', 'butter'), item(1, '', 'onion')],
  steps: [step('Fry.'), step('Simmer.'), step('Glaze.')],
  ...{ seen: [], cues: [] },
  ...of,
});
type Uses = [step: number, item: number, qty?: number | null, from?: string][];
const answer = (uses: Uses) =>
  JSON.stringify({
    steps: uses.map(([at, n, qty, from]) => ({ step: at, uses: [{ item: n, qty, from }] })),
  });
const butter = (of: Partial<Placing>, uses: Uses) => {
  const put = readPlaces(placing(of), answer([[2, 2], ...uses]))!;
  const at = put.steps.map((s) => s?.find((i) => i.name === 'butter'));
  return { ...put, qty: at.map((i) => i && i.qty), guess: at.some((i) => i?.guess) };
};

describe('a pasted recipe’s ingredients on the steps', () => {
  it('loses none and makes none up', () => {
    const put = readPlaces(
      placing(),
      answer([
        [1, 1],
        [1, 1],
        [2, 7],
        [9, 2],
      ]),
    );
    expect(put).toEqual({
      steps: [[item(6, 'tbsp', 'butter')], [], []],
      ...{ leftover: [item(1, '', 'onion')], open: false },
    });
  });

  it('divides by what the video shows, adding up to the recipe’s, as guesses', () => {
    const uses: Uses = [
      [1, 1, 2, 'video'],
      [3, 1, 1, 'video'],
    ];
    expect(butter({}, uses)).toMatchObject({ qty: [4, undefined, 2], guess: true, open: true });
    // Whatever doesn't divide evenly goes with the biggest.
    const five = { ingredients: [item(5, 'tbsp', 'butter'), item(1, '', 'onion')] };
    expect(butter(five, uses).qty).toEqual([3.5, undefined, 1.5]);
  });

  it('takes what the recipe or the cook says as it is, and what remains', () => {
    const recipe = '6 tbsp butter. Fry in 2 tbsp, glaze with the rest.';
    const sure = { qty: [2, undefined, 4], guess: false, open: false };
    expect(
      butter({ recipe }, [
        [1, 1, 2, 'recipe'],
        [3, 1, 4, 'recipe'],
      ]),
    ).toMatchObject(sure);
    expect(
      butter({ recipe }, [
        [1, 1, 2, 'recipe'],
        [3, 1, null, 'none'],
      ]),
    ).toMatchObject(sure);
    const halves: Uses = [
      [1, 1, 3, 'recipe'],
      [3, 1, 3, 'recipe'],
    ];
    expect(butter({ recipe: 'half the butter' }, halves)).toMatchObject({ guess: false });
    // Nobody said three.
    expect(butter({ recipe }, halves)).toMatchObject({ guess: true });
  });

  it('puts all of it at first when nothing shows how much, and none for “more to serve”', () => {
    const plain = { qty: [6, undefined, null], guess: false };
    expect(
      butter({}, [
        [1, 1, null, 'none'],
        [3, 1, null, 'none'],
      ]),
    ).toMatchObject(plain);
    expect(
      butter({}, [
        [1, 1, 6, 'recipe'],
        [3, 1, null, 'none'],
      ]),
    ).toMatchObject({
      ...plain,
      open: false,
    });
  });

  it('leaves a step you filled in alone, and asks about what it lacks', () => {
    const mine = { text: 'Fry.', yours: true, ingredients: [item(2, 'tbsp', 'butter')] };
    const of = placing({ steps: [mine, step('Simmer.')] });
    expect(
      readPlaces(
        of,
        answer([
          [1, 1],
          [1, 2],
        ]),
      ),
    ).toMatchObject({
      ...{ steps: [null, []], leftover: [{ name: 'onion' }] },
    });
  });

  it('asks once more when the answer can’t be read, then gives up', async () => {
    const ask = jest.fn(async () => 'Sorry');
    expect(await placeIngredients(placing(), ask)).toBeNull();
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it('takes only what it should from the phone', () => {
    expect(placingFrom({ steps: [{ text: 'Fry.' }] })).toBeNull();
    expect(placingFrom({ ...placing(), steps: [{ text: 4, yours: 'yes' }] })?.steps).toEqual([
      { text: '', ingredients: [] },
    ]);
  });
});
