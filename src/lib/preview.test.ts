/// <reference types="jest" />

import { previewEnd } from '../../supabase/functions/_shared/preview';

it('is 10 seconds, or half of a video under 20', () => {
  expect(previewEnd(59)).toBe(10);
  expect(previewEnd(20)).toBe(10);
  expect(previewEnd(12)).toBe(6);
  // A length nobody recorded.
  expect(previewEnd(0)).toBe(10);
});
