import { fineAt } from './film-strip';

it('goes a frame at a time once it’s opened up, and stays in the video', () => {
  // 2 seconds across 300 points, opened at 1:40 with the frame at 90.
  const fine = { left: 90, t: 100 };
  expect(fineAt(fine, 90, 300, 200)).toBe(100);
  // A frame is 5 points.
  expect(fineAt(fine, 95, 300, 200)).toBeCloseTo(100 + 1 / 30);
  expect(fineAt(fine, 96, 300, 200)).toBeCloseTo(100 + 1 / 30);
  expect(fineAt(fine, 0, 300, 200)).toBeCloseTo(99.4);
  expect(fineAt({ left: 90, t: 0.2 }, 0, 300, 200)).toBe(0);
  expect(fineAt({ left: 90, t: 199.9 }, 300, 300, 200)).toBe(200);
});
