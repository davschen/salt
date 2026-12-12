/// <reference types="jest" />

import { sortCooks } from './recipes';

describe('sortCooks', () => {
  it('puts people with photos first, newest first within each group', () => {
    const sorted = sortCooks([
      { id: 'a', name: 'A', cookedAt: '2026-12-10T10:00:00Z', photo: false },
      { id: 'b', name: 'B', cookedAt: '2026-12-09T10:00:00Z', photo: true },
      { id: 'c', name: 'C', cookedAt: '2026-12-11T10:00:00Z', photo: false },
      { id: 'd', name: 'D', cookedAt: '2026-12-10T12:00:00Z', photo: true },
    ]);
    expect(sorted.map((c) => c.id)).toEqual(['d', 'b', 'c', 'a']);
  });
});
