/// <reference types="jest" />

import { placeOf } from './panel';

const screen = { width: 390, top: 50, bottom: 810 };
const size = { width: 300, height: 240 };
const button = { x: 280, y: 300, width: 90, height: 36 };

it('opens under its button, on the edge that’s asked', () => {
  expect(placeOf(button, size, 'right', screen)).toEqual({ ...size, x: 70, y: 344 });
  expect(placeOf({ ...button, x: 50 }, size, 'left', screen)).toEqual({ ...size, x: 50, y: 344 });
});

it('goes over it when there’s no room under it, and stays on the screen', () => {
  expect(placeOf({ ...button, y: 700 }, size, 'right', screen).y).toBe(700 - 8 - 240);
  expect(placeOf({ ...button, x: 100 }, size, 'right', screen).x).toBe(12);
  expect(placeOf(button, { width: 300, height: 700 }, 'right', screen).y).toBe(98);
});
