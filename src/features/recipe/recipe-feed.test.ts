/// <reference types="jest" />
import { sidewaysSwipe } from './recipe-feed';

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
