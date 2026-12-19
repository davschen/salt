/// <reference types="jest" />
import { swipeSide } from './tab-swipe';

jest.mock('expo-router', () => ({ useRouter: () => ({}) }));
jest.mock('./use-signed-in', () => ({ useSignedIn: () => (fn: () => void) => fn }));

describe('swipeSide', () => {
  it('a long swipe right goes to what sits on the left', () => {
    expect(swipeSide(120, 0)).toBe('left');
  });
  it('a long swipe left goes to what sits on the right', () => {
    expect(swipeSide(-120, 0)).toBe('right');
  });
  it('a short, fast flick counts', () => {
    expect(swipeSide(30, 900)).toBe('left');
    expect(swipeSide(-30, -900)).toBe('right');
  });
  it('a short, slow nudge does nothing', () => {
    expect(swipeSide(30, 100)).toBeNull();
    expect(swipeSide(-40, -200)).toBeNull();
  });
});
