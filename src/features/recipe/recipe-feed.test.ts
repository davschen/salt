/// <reference types="jest" />
import type { Recipe } from '@/data';

import { inPlace, isMounted, middleFor, sidewaysSwipe } from './recipe-feed';

describe('sideways swipes on the video', () => {
  it('goes back on a swipe right, anywhere', () => {
    expect(sidewaysSwipe(120, 0)).toBe('back');
    expect(sidewaysSwipe(30, 900)).toBe('back');
  });
  it('opens the creator on a swipe left', () => {
    expect(sidewaysSwipe(-120, 0)).toBe('creator');
    expect(sidewaysSwipe(-30, -900)).toBe('creator');
  });
  it('ignores a short, slow nudge', () => {
    expect(sidewaysSwipe(30, 100)).toBeNull();
    expect(sidewaysSwipe(-40, -200)).toBeNull();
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
