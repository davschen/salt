import { pace } from './pace';

it('goes by what this phone just sent, and by a weak connection when nothing has been', () => {
  const speed = pace();
  expect(speed.takes(1_000_000)).toBe(25_000);
  // Two at once, 1000 KB in 10 seconds with the server's own time off it.
  speed.sent(500_000, 0, 10_000);
  speed.sent(500_000, 2000, 12_500);
  expect(speed.takes(200_000)).toBe(2000);
});
