/// <reference types="jest" />

import { initials } from './avatar';

describe('initials', () => {
  it('takes two initials and drops punctuation', () => {
    expect(initials("Maria's kitchen", 'sm')).toBe('MK');
  });
  it('takes one initial at xs', () => {
    expect(initials("Maria's kitchen", 'xs')).toBe('M');
  });
  it('handles a single name', () => {
    expect(initials('Kenji', 'md')).toBe('K');
  });
});
