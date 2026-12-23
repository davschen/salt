/// <reference types="jest" />
import type { Recipe } from '@/data';

import { inPlace, sidewaysSwipe } from './recipe-feed';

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
