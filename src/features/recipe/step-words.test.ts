import { closedAt } from './step-words';

const word = (x: number, y: number, width = 40) => ({ x, y, width, height: 24 });

describe('where a step’s words stop while it’s closed', () => {
  it('ends the second line at the last whole word that leaves room for the …', () => {
    const words = [word(0, 0), word(40, 0), word(0, 24), word(40, 24), word(80, 24), word(0, 48)];
    expect(closedAt(words, 130, 10)).toEqual({ shown: 5, x: 120, y: 24 });
    expect(closedAt(words, 125, 10)).toEqual({ shown: 4, x: 80, y: 24 });
  });

  it('hides nothing when it all fits', () => {
    expect(closedAt([word(0, 0), word(0, 24)], 130, 10)).toBeNull();
  });
});
