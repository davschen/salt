import { fireEvent, screen } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { Text } from 'react-native';

import { Gone } from '@/data';
import { renderRoutes } from '../../test/render';

import { NotHere, UnknownPage } from './not-here';

const refetch = jest.fn();
const asked = { error: null, failureReason: null, failureCount: 0, refetch };
const Home = () => <Text>Home</Text>;
const open = (of: Partial<Omit<typeof asked, 'error'>> & { error?: Error }, close?: () => void) =>
  renderRoutes(
    {
      _layout: () => <Stack />,
      index: Home,
      here: () => (
        <NotHere what="recipe" asked={{ ...asked, ...of }} close={close} loading={<Text>…</Text>} />
      ),
    },
    '/here',
  );

it('is only the way out while it loads, and after one bad try', async () => {
  const close = jest.fn();
  await open({ failureCount: 1 }, close);
  expect(screen.getByText('…')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  expect(close).toHaveBeenCalled();
});

it('says that there’s no connection, and tries again', async () => {
  await open({ failureCount: 2 });
  expect(screen.getByText('No connection')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(refetch).toHaveBeenCalled();
});

it('says that it’s gone, and leads Home', async () => {
  await open({ error: new Gone() });
  expect(screen.getByText('This recipe isn’t here anymore')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Go to Home' }));
  expect(await screen.findByText('Home')).toBeOnTheScreen();
});

it('is the page for an address nobody knows', async () => {
  await renderRoutes({ index: Home, '+not-found': UnknownPage }, '/nothing/here');
  expect(screen.getByText('This page isn’t here anymore')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  expect(await screen.findByText('Home')).toBeOnTheScreen();
});
