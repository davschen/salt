/// <reference types="jest" />
import { momentAt, nudged, pieceAt } from './scrub';

const spans = [4, 10, 6];

describe('scrubbing the chapter bar', () => {
  it('goes over the whole video, and no further', () => {
    expect(momentAt(150, 300, spans)).toBe(10);
    expect(momentAt(-20, 300, spans)).toBe(0);
    expect(momentAt(400, 300, spans)).toBe(20);
  });
  it('stays inside one step, which has the whole width', () => {
    expect(momentAt(0, 300, spans, 1)).toBe(4);
    expect(momentAt(150, 300, spans, 1)).toBe(9);
    expect(momentAt(999, 300, spans, 1)).toBe(14);
  });
  it('knows the piece under a moment', () => {
    expect(pieceAt(spans, 0)).toEqual({ index: 0, progress: 0 });
    expect(pieceAt(spans, 9)).toEqual({ index: 1, progress: 0.5 });
    expect(pieceAt(spans, 20)).toEqual({ index: 2, progress: 1 });
  });
  it('moves by a step, or by 2 seconds inside one', () => {
    expect(nudged(spans, 9, 1)).toBe(14);
    expect(nudged(spans, 9, -1)).toBe(0);
    expect(nudged(spans, 15, 1)).toBe(14);
    expect(nudged(spans, 9, 1, 1)).toBe(11);
    expect(nudged(spans, 13, 1, 1)).toBe(14);
    expect(nudged(spans, 5, -1, 1)).toBe(4);
  });
});
