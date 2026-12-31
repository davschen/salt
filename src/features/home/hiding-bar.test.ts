/// <reference types="jest" />

import { barAfter, barAtRest } from './hiding-bar';

const BAR = 115;
const END = 5000;
/** Where the bar is after the feed went through these places. */
const through = (...ys: number[]) =>
  ys.slice(1).reduce((hidden, y, i) => barAfter(hidden, ys[i], y, END, BAR), 0);

it('goes with the finger, point for point, and comes back from anywhere', () => {
  expect(through(0, 20)).toBe(20);
  expect(through(0, 20, 45)).toBe(45);
  expect(through(0, 900)).toBe(BAR);
  expect(through(0, 900, 880)).toBe(BAR - 20);
  expect(through(0, 900, 880, 890)).toBe(BAR - 10);
  expect(through(0, 900, 300)).toBe(0);
});

it('doesn’t count the bounce at either end', () => {
  expect(through(0, -80, -30, 0)).toBe(0);
  expect(through(0, -80, 10)).toBe(10);
  // Past the end and back: it stays away.
  expect(through(0, END, END + 90, END + 20, END)).toBe(BAR);
  // A feed shorter than the screen.
  expect(barAfter(0, 0, 40, -200, BAR)).toBe(0);
});

it('is never further away than the feed has gone', () => {
  expect(barAfter(BAR, 500, 12, END, BAR)).toBe(0);
  expect(barAfter(BAR, 30, 30, END, BAR)).toBe(30);
});

it('rests at the nearer end, and open near the top', () => {
  expect(barAtRest(10, 900, BAR)).toBe(0);
  expect(barAtRest(BAR - 10, 900, BAR)).toBe(BAR);
  expect(barAtRest(BAR - 10, BAR - 10, BAR)).toBe(0);
});
