import { videoHeight, videoSpot } from './video-size';

/** Between cook mode's header and its buttons. */
const room = (height: number, top: number, bottom: number) =>
  height - (top + 8 + 46 + 16) - (56 + bottom + 12);

it('leaves room for five lines and four ingredients, three on the smallest phones', () => {
  const words = (rows: number) => 40 + 22 + 150 + 16 + rows * 45;
  const usual = room(852, 59, 34);
  expect(videoHeight({ room: usual, card: 353, font: 1 })).toBe(usual - words(4));
  const small = room(667, 20, 0);
  const high = videoHeight({ room: small, card: 335, font: 1 });
  expect(high).toBeGreaterThanOrEqual(170);
  expect(high).toBeLessThanOrEqual(small - words(3) + 25);
});

it('is never taller than the timer’s card, nor too low for its buttons', () => {
  expect(videoHeight({ room: 1200, card: 353, font: 1 })).toBe(353);
  expect(videoHeight({ room: 500, card: 335, font: 2 })).toBe(170);
});

it('goes from the whole card to its lower left corner', () => {
  const at = { left: 20, top: 100, card: 350, high: 220 };
  expect(videoSpot(0, at)).toEqual({ x: 195, y: 210, w: 350, h: 220, r: 20 });
  expect(videoSpot(1, at)).toEqual({ x: 60, y: 404, w: 48, h: 60, r: 8 });
});
