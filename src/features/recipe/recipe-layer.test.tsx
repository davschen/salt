/// <reference types="jest" />
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router, Slot, Stack } from 'expo-router';

import { HomeScreen } from '../home';
import { useLayers } from '@/lib/recipe-layer';

import { renderRoutes, resetMe } from '../../../test/render';
import { RecipeFeed } from './recipe-feed';
import { RecipeLayers } from './recipe-layer';

const routes = {
  _layout: () => (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <RecipeLayers />
    </>
  ),
  index: HomeScreen,
  'recipe/[id]': RecipeFeed,
  'creator/[id]': () => null,
  '(tabs)/_layout': () => <Slot />,
};
const layer = () => useLayers.getState().layers.at(-1);

const openOne = async () => {
  await renderRoutes(routes, '/');
  await fireEvent.press(await screen.findByRole('link', { name: 'Open Pork belly egg biscuit' }));
  await waitFor(() => expect(layer()?.state).toBe('open'), { timeout: 3000 });
};

beforeEach(() => {
  resetMe();
  useLayers.setState({ layers: [] });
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

it('puts a copy under a page that opens over it, and takes its place again after', async () => {
  await openOne();
  await fireEvent.press(screen.getAllByRole('link', { name: "Theo cooks's page" }).at(-1)!);
  await waitFor(() => expect(screen).toHavePathname('/creator/c-theo'));
  await waitFor(() => expect(layer()?.away).toBe('away'));
  await act(() => router.back());
  await waitFor(() => expect(layer()?.away).toBe('no'), { timeout: 3000 });
  expect(screen).toHavePathname('/');
  expect(layer()?.state).toBe('open');
});

it('goes when something else takes over the page under it', async () => {
  await openOne();
  await act(() => router.push('/creator/c-maria'));
  await waitFor(() => expect(layer()).toBeUndefined());
  expect(screen).toHavePathname('/creator/c-maria');
});
