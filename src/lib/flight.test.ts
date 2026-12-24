import { frameAt, insideAt, wholeOf, wordsAt } from './flight';

const screen = { width: 402, height: 874 };
const tile = { x: 200, y: 500, w: 133, h: 166, r: 8, low: 0 };
const move = (style: { transform: object[] }) => Object.assign({}, ...style.transform);

it('starts exactly on its picture and ends exactly on the screen, corners too', () => {
  const home = frameAt(0, tile, screen, 62);
  expect(home).toMatchObject({
    width: 133,
    height: 166,
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 0,
  });
  expect(move(home)).toEqual({ translateX: 200 - 133 / 2, translateY: 500 - 83 });
  const full = frameAt(1, tile, screen, 62);
  expect(full).toMatchObject({ ...screen, borderTopLeftRadius: 62, borderBottomLeftRadius: 62 });
  expect(move(full)).toEqual({ translateX: 0, translateY: 0 });
});

it('covers the frame all the way, without changing its shape', () => {
  const whole = wholeOf(9 / 16, screen);
  for (const g of [0, 0.3, 0.7, 1]) {
    const { width, height } = frameAt(g, tile, screen, 62);
    const { scale } = move(insideAt(g, tile, screen, whole));
    expect(whole.width * scale).toBeGreaterThanOrEqual(width - 0.01);
    expect(whole.height * scale).toBeGreaterThanOrEqual(height - 0.01);
  }
});

it('keeps the words as wide as the frame and on its bottom', () => {
  for (const g of [0.2, 0.6, 1]) {
    const { width, height } = frameAt(g, tile, screen, 62);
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
