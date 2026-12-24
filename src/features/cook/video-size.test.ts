import { videoSpot } from './video-size';

it('goes from the whole card to its lower left corner', () => {
  const at = { left: 20, top: 100, card: 350 };
  expect(videoSpot(0, at)).toEqual({ x: 195, y: 275, w: 350, h: 350, r: 20 });
  expect(videoSpot(1, at)).toEqual({ x: 60, y: 404, w: 48, h: 60, r: 8 });
});
