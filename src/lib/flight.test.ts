import { frameAt, insideAt, lowerAt, wholeOf, wordsAt } from './flight';

const screen = { width: 402, height: 874 };
const tile = { x: 200, y: 500, w: 133, h: 166, r: 8, low: 0 };
const move = (style: { transform: object[] }) => Object.assign({}, ...style.transform);

/** The frame the two windows leave, on the screen. */
const seen = (g: number) => {
  const upper = move(frameAt(g, tile, screen, 62));
  const { scale } = upper;
  const left = screen.width / 2 + upper.translateX - (scale * screen.width) / 2;
  const top = screen.height / 2 + upper.translateY - (scale * screen.height) / 2;
  const long = screen.height + move(lowerAt(g, tile, screen, 62)).translateY;
  return { left, top, width: scale * screen.width, height: scale * long, scale, long };
};
const near = (a: object, b: Record<string, number>) => {
  for (const [key, value] of Object.entries(b))
    expect((a as Record<string, number>)[key]).toBeCloseTo(value);
};

it('starts exactly on its picture and ends exactly on the screen, corners too', () => {
  near(seen(0), { left: 200 - 133 / 2, top: 500 - 83, width: 133, height: 166 });
  expect(frameAt(0, tile, screen, 62).borderRadius * seen(0).scale).toBeCloseTo(8);
  expect(lowerAt(0, tile, screen, 62).borderRadius).toBe(0);
  near(seen(1), { left: 0, top: 0, ...screen });
  expect(frameAt(1, tile, screen, 62).borderRadius).toBe(62);
  expect(lowerAt(1, tile, screen, 62).borderRadius).toBe(62);
});

it('covers the frame all the way, in its middle, without changing its shape', () => {
  const whole = wholeOf(9 / 16, screen);
  for (const g of [0, 0.3, 0.7, 1]) {
    const { long } = seen(g);
    const { translateX, translateY, scale } = move(insideAt(g, tile, screen, whole));
    expect(whole.width * scale).toBeGreaterThanOrEqual(screen.width - 0.01);
    expect(whole.height * scale).toBeGreaterThanOrEqual(long - 0.01);
    expect(whole.width / 2 + translateX).toBeCloseTo(screen.width / 2);
    // The lower window is slid up by what the frame is shorter than the screen.
    expect(whole.height / 2 + translateY + long - screen.height).toBeCloseTo(long / 2);
  }
});

it('never changes a size: only moves, scales, fades and rounds', () => {
  const whole = wholeOf(9 / 16, screen);
  for (const style of [
    frameAt(0.5, tile, screen, 62),
    lowerAt(0.5, tile, screen, 62),
    insideAt(0.5, tile, screen, whole),
    wordsAt(0.5, tile, screen),
  ])
    for (const key of Object.keys(style))
      expect(['transform', 'opacity', 'borderRadius']).toContain(key);
});

it('keeps the words as wide as the frame and on its bottom', () => {
  for (const g of [0.2, 0.6, 1]) {
    const { width, height } = seen(g);
    const { translateX, translateY, scale } = move(wordsAt(g, tile, screen));
    expect(scale * screen.width).toBeCloseTo(width);
    // Scaled round its middle.
    const middle = { x: screen.width / 2 + translateX, y: screen.height / 2 + translateY };
    expect(middle.x).toBeCloseTo(width / 2);
    expect(middle.y + (scale * screen.height) / 2).toBeCloseTo(height);
  }
  expect(wordsAt(0.1, tile, screen).opacity).toBe(0);
  expect(wordsAt(0.7, tile, screen).opacity).toBe(1);
});
