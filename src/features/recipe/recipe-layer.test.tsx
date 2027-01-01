/// <reference types="jest" />
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router, Slot, Stack } from 'expo-router';

import { OverPage } from '@/lib/over-page';
import { go, useLayers, useOvers } from '@/lib/recipe-layer';

import { CreatorScreen } from '../creator';
import { HomeScreen } from '../home';

import { renderRoutes, resetMe } from '../../../test/render';
import { RecipeFeed } from './recipe-feed';
import { RecipeLayers } from './recipe-layer';

const routes = {
  _layout: () => (
    <OverPage.Provider value={(props) => <CreatorScreen {...props} />}>
      <Stack screenOptions={{ headerShown: false }} />
      <RecipeLayers />
    </OverPage.Provider>
  ),
  index: HomeScreen,
  'recipe/[id]': RecipeFeed,
  'creator/[id]': () => null,
  'subscribe/[id]': () => null,
  '(tabs)/_layout': () => <Slot />,
};
const layer = () => useLayers.getState().layers.at(-1);
const over = () => useOvers.getState().pages.at(-1);
/** Theo's page over the video, all the way in. */
const openTheirs = async () => {
  await openOne();
  await fireEvent.press(screen.getAllByRole('link', { name: "Theo cooks's page" }).at(-1)!);
  await waitFor(() => expect(over()?.state).toBe('there'));
};

const openOne = async () => {
  await renderRoutes(routes, '/');
  await fireEvent.press(await screen.findByRole('link', { name: /^Open Pork belly egg biscuit,/ }));
  await waitFor(() => expect(layer()?.state).toBe('open'), { timeout: 3000 });
};

beforeEach(() => {
  resetMe();
  useLayers.setState({ layers: [] });
  useOvers.setState({ pages: [] });
});

it('opens a recipe over Home, and Back brings it home', async () => {
  await openOne();
  // Home never went anywhere.
  expect(screen).toHavePathname('/');
  expect(screen.getByRole('button', { name: 'Start cooking' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
  await waitFor(() => expect(layer()).toBeUndefined());
  expect(screen.queryByRole('button', { name: 'Start cooking' })).toBeNull();
});

it('slides a creator’s page over the video, which waits there and goes on after', async () => {
  await openTheirs();
  // Nothing moved under it: no other page, no copy.
  expect(screen).toHavePathname('/');
  expect(layer()?.away).toBe('no');
  expect(await screen.findByText('Brunch, butter, and patience.')).toBeOnTheScreen();
  await fireEvent.press(screen.getAllByRole('button', { name: 'Back' }).at(-1)!);
  await waitFor(() => expect(over()).toBeUndefined());
  expect(layer()?.state).toBe('open');
  expect(screen.getByRole('button', { name: 'Start cooking' })).toBeOnTheScreen();
});

it('puts a copy under a page that opens over all of it, and takes its place again after', async () => {
  await openTheirs();
  await act(() => go(router, '/subscribe/c-theo'));
  await waitFor(() => expect(screen).toHavePathname('/subscribe/c-theo'));
  await waitFor(() => expect([layer()?.away, over()?.away]).toEqual(['away', 'away']));
  await act(() => router.back());
  await waitFor(() => expect([layer()?.away, over()?.away]).toEqual(['no', 'no']), {
    timeout: 3000,
  });
  expect(screen).toHavePathname('/');
  expect(over()?.state).toBe('there');
});

it('goes when something else takes over the page under it', async () => {
  await openOne();
  await act(() => router.push('/creator/c-maria'));
  await waitFor(() => expect(layer()).toBeUndefined());
  expect(screen).toHavePathname('/creator/c-maria');
});
