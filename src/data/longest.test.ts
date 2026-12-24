/// <reference types="jest" />
import { aacSeconds, tooLong } from '../../supabase/functions/_shared/longest';

it('allows ten minutes and a few seconds, and tells how long a sound is', () => {
  expect([605, 606].map(tooLong)).toEqual([false, true]);
  // Frames of 9 bytes at 44.1 kHz: 1024 samples each.
  const frame = [0xff, 0xf1, 4 << 2, 0, 9 >> 3, (9 & 7) << 5, 0, 1, 2];
  const sound = new Uint8Array(Array.from({ length: 431 }, () => frame).flat());
  expect(aacSeconds(sound)).toBeCloseTo(10, 1);
  expect(aacSeconds(new Uint8Array([1, 2, 3]))).toBe(0);
});
