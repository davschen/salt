import { momentIn } from './comments';

const chapters = [0, 10, 20].map((start) => ({ start }));

it('keeps where the video is paused, in that step, else its middle', () => {
  expect(momentIn(chapters, 40, 1)).toBe(15);
  expect(momentIn(chapters, 40, 1, 12.5)).toBe(12.5);
  expect(momentIn(chapters, 40, 1, 33)).toBe(15);
  expect(momentIn(chapters, 40, 2)).toBe(30);
});
