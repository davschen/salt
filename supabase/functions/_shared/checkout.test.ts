import { onStatement } from './checkout';

it('says Salt and the creator on the card statement, within what banks take', () => {
  expect(onStatement('Maria')).toBe('SALT MARIA');
  expect(onStatement('José Núñez')).toBe('SALT JOSE NUNEZ');
  expect(onStatement("Mom's <Kitchen> & Co")).toBe('SALT MOMS KITCHEN CO');
  expect(onStatement('Alexandria Montgomery-Smith')).toBe('SALT ALEXANDRIA MONTGO');
  for (const name of ['陳小明', '', '🍳', '123']) expect(onStatement(name)).toBe('COOKWITHSALT');
});
