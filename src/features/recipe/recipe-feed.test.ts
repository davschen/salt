/// <reference types="jest" />
import type { Recipe } from '@/data';
import { goesOn, restOf } from '@/lib/over-page';

import { inPlace, isMounted, middleFor, swipedBack } from './recipe-feed';

describe('swipes on the video', () => {
  it('go back to the right, anywhere, far or fast enough', () => {
    expect(swipedBack(120, 0)).toBe(true);
    expect(swipedBack(30, 900)).toBe(true);
    expect(swipedBack(30, 100)).toBe(false);
  });
  it('take the creator’s page on or back, by how far and how fast', () => {
    expect(goesOn(200, 0, 393)).toBe(true);
    expect(goesOn(20, 900, 393)).toBe(true);
    expect(goesOn(60, 0, 393)).toBe(false);
    // The rest at the finger's speed, and never slower than by itself.
    expect(restOf(100, 1500)).toBe(200);
    expect(restOf(300, 200)).toBe(350);
    expect(restOf(300, 0)).toBe(350);
    // Turned round at the last moment.
    expect(goesOn(300, -900, 393)).toBe(false);
  });
});

describe('the videos you swipe through', () => {
  const r = (id: string, title = id) => ({ id, title }) as Recipe;
  const ids = (list: Recipe[]) => list.map((x) => x.id).join(' ');
  it('keep their places when the feed changes under them', () => {
    const pages = [r('a'), r('b'), r('c')];
    // A new one was posted, b is gone, d has loaded.
    const now = inPlace(pages, [r('new'), r('a', 'A renamed'), r('c'), r('d')]);
    expect(ids(now)).toBe('a b c new d');
    expect(now[0].title).toBe('A renamed');
  });
  it('are there once each, also a pick that is new too', () => {
    expect(ids(inPlace([], [r('a'), r('b'), r('a')]))).toBe('a b');
  });
});

describe('which videos are ready', () => {
  const mounted = (index: number, rest: number) =>
    [0, 1, 2, 3, 4, 5, 6].filter((i) => isMounted(i, index, rest));

  it('the one before and the two after, and only yours while it opens', () => {
    expect(mounted(2, 2)).toEqual([1, 2, 3, 4]);
    expect([0, 1, 2, 3].filter((i) => isMounted(i, 1, 1, true))).toEqual([1]);
  });

  it('never lets you flip onto one that isn’t, however fast', () => {
    let rest = 0;
    for (const page of [1, 2, 3, 4, 5, 4, 3, 2, 1, 0]) {
      expect(mounted(page, rest)).toContain(page);
      rest = middleFor(page, rest);
      expect(mounted(page, rest)).toContain(page + 1);
      if (page) expect(mounted(page, rest)).toContain(page - 1);
    }
  });

  it('leaves everything where it is as long as it can', () => {
    expect(middleFor(1, 0)).toBe(0);
    expect(middleFor(2, 0)).toBe(2);
  });
});
