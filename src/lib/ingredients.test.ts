/// <reference types="jest" />

import {
  amount,
  formatQty,
  ingredientLine,
  parseIngredient,
  parseIngredients,
  unitsFor,
} from './ingredients';

describe('parseIngredient', () => {
  it.each([
    ['1½ tsp kosher salt', { qty: 1.5, unit: 'tsp', name: 'kosher salt' }],
    ['6 bone-in chicken thighs', { qty: 6, unit: '', name: 'bone-in chicken thighs' }],
    ['1 1/2 cups flour', { qty: 1.5, unit: 'cup', name: 'flour' }],
    ['3/4 cup milk', { qty: 0.75, unit: 'cup', name: 'milk' }],
    ['Salt to taste', { qty: null, unit: '', name: 'Salt' }],
    ['2 eggs', { qty: 2, unit: '', name: 'eggs' }],
    ['200g rice', { qty: 200, unit: 'g', name: 'rice' }],
    ['2 Tablespoons olive oil', { qty: 2, unit: 'tbsp', name: 'olive oil' }],
    ['1,5 l stock', { qty: 1.5, unit: 'l', name: 'stock' }],
    ['eel, 4', { qty: 4, unit: '', name: 'eel' }],
    ['garlic 3 cloves', { qty: 3, unit: 'clove', name: 'garlic' }],
    ['a pinch of salt', { qty: 1, unit: 'pinch', name: 'salt' }],
    ['half a lemon', { qty: 0.5, unit: '', name: 'lemon' }],
    ['two onions', { qty: 2, unit: '', name: 'onions' }],
    ['2-3 cloves garlic', { qty: 3, unit: 'clove', name: 'garlic' }],
    ['2 to 3 carrots', { qty: 3, unit: '', name: 'carrots' }],
    ['1-1/2 cups milk', { qty: 1.5, unit: 'cup', name: 'milk' }],
    ['- 1 can of beans', { qty: 1, unit: 'can', name: 'beans' }],
    ['2 cloves', { qty: 2, unit: '', name: 'cloves' }],
    ['a few sprigs of thyme', { qty: null, unit: '', name: 'a few sprigs of thyme' }],
    ['7-up', { qty: null, unit: '', name: '7-up' }],
    ['0 eggs', { qty: null, unit: '', name: 'eggs' }],
    ['2', { qty: 2, unit: '', name: '' }],
    ['200g', { qty: 200, unit: 'g', name: '' }],
  ])('%s', (line, expected) => expect(parseIngredient(line)).toEqual(expected));
  it('skips blank lines', () => expect(parseIngredients('2 eggs\n\n1 lemon')).toHaveLength(2));
});

describe('formatQty and amount', () => {
  it.each([
    [1.5, '1½'],
    [0.5, '½'],
    [2, '2'],
    [1 / 3, '⅓'],
    [2.25, '2¼'],
    [1.2, '1.2'],
  ])('%s → %s', (n, out) => expect(formatQty(n)).toBe(out));
  it('scales with servings', () => {
    expect(amount({ qty: 1.5, unit: 'tsp', name: 'salt' }, 2)).toBe('3 tsp');
    expect(amount({ qty: 6, unit: '', name: 'thighs' }, 0.5)).toBe('3');
    expect(amount({ qty: null, unit: '', name: 'salt' })).toBe('');
  });
  it('round-trips to text', () => {
    const lines = ['1½ tsp salt', '2 eggs', 'Pepper', '3 cups flour'];
    expect(parseIngredients(lines.join('\n')).map(ingredientLine)).toEqual(lines);
  });
  it('writes one or several of a unit', () => {
    expect(amount({ qty: 1, unit: 'cup', name: 'milk' })).toBe('1 cup');
    expect(amount({ qty: 1, unit: 'cup', name: 'milk' }, 3)).toBe('3 cups');
    // Recipes saved before units were tidied up.
    expect(amount({ qty: 2, unit: 'cups', name: 'milk' }, 0.5)).toBe('1 cup');
  });
});

describe('unitsFor', () => {
  it.each(['2 pasta', '1 shrimp', '3 salt', '1 olive oil', '2 pepper'])('asks for %s', (line) =>
    expect(unitsFor(parseIngredient(line))).toHaveLength(3),
  );
  it.each(['2 eggs', '200g pasta', 'salt', '1 butternut squash', '2 bell pepper', '4 pork chops'])(
    'takes %s as it is',
    (line) => expect(unitsFor(parseIngredient(line))).toBeNull(),
  );
});

it('shows metric amounts as a scale does', () => {
  const g = (qty: number, unit = 'g') => amount({ qty, unit, name: '' });
  expect([g(0.3), g(12.5), g(350), g(1.5, 'kg'), g(0.25, 'l')]).toEqual([
    '0.3 g',
    '12.5 g',
    '350 g',
    '1.5 kg',
    '0.25 l',
  ]);
  expect(amount({ qty: 0.3, unit: 'g', name: '' }, 1.5)).toBe('0.45 g');
  expect(g(0.5, 'tsp')).toBe('½ tsp');
});
