/// <reference types="jest" />
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Link } from 'expo-router';
import { Pressable, View } from 'react-native';

import { renderRoutes, resetMe } from '../../../test/render';
import { RecipeFeed } from './recipe-feed';

// The real router: what's under test is what it hands to iOS.
jest.mock('expo-router', () => jest.requireActual('expo-router'));
const mockLimits: unknown[] = [];
jest.mock('expo-router/build/link/preview/native', () => ({
  ...jest.requireActual('expo-router/build/link/preview/native'),
  LinkZoomTransitionSource: ({ children }: { children?: unknown }) => children ?? null,
  LinkZoomTransitionEnabler: (p: { dismissalBoundsRect: unknown }) => {
    mockLimits.push(p.dismissalBoundsRect);
    return null;
  },
}));

const Home = () => (
  <Link href="/recipe/r-gnocchi" asChild>
    <Pressable accessibilityRole="button" accessibilityLabel="Open">
      <Link.AppleZoom>
        <View />
      </Link.AppleZoom>
    </Pressable>
  </Link>
);

// Without this, iOS closes the player on every swipe down, also the one for the previous video.
it('tells iOS its own swipe-to-close may only start at the left edge', async () => {
  resetMe();
  await renderRoutes({ index: Home, 'recipe/[id]': RecipeFeed }, '/');
  await fireEvent.press(screen.getByLabelText('Open'));
  await act(async () => {});
  expect(mockLimits.length).toBeGreaterThan(0);
  expect(mockLimits.at(-1)).toEqual({ maxX: 28 });
});
