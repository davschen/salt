/// <reference types="jest" />

import {
  amount,
  formatQty,
  ingredientsText,
  parseIngredient,
  parseIngredients,
} from './ingredients';

describe('parseIngredient', () => {
  it.each([
    ['1½ tsp kosher salt', { qty: 1.5, unit: 'tsp', name: 'kosher salt' }],
    ['6 bone-in chicken thighs', { qty: 6, unit: '', name: 'bone-in chicken thighs' }],
    ['1 1/2 cups flour', { qty: 1.5, unit: 'cups', name: 'flour' }],
    ['3/4 cup milk', { qty: 0.75, unit: 'cup', name: 'milk' }],
    ['Salt to taste', { qty: null, unit: '', name: 'Salt to taste' }],
    ['2 eggs', { qty: 2, unit: '', name: 'eggs' }],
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
    expect(ingredientsText(parseIngredients('1½ tsp salt\n2 eggs\nPepper'))).toBe(
      '1½ tsp salt\n2 eggs\nPepper',
    );
  });
});
