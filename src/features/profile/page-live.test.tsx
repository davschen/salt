/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { Text } from 'react-native';

import { useMe } from '@/data';
import { posted, usePageLive } from '@/lib/link';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { PageLive } from './page-live';
import { ProfileScreen } from './profile-screen';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));
const copied = jest.mocked(Clipboard.setStringAsync);

const Home = () => (
  <>
    <Text>Home</Text>
    <PageLive />
  </>
);
const title = () => screen.queryByText('Your page is live');
const press = (name: string | RegExp) =>
  act(async () => void (await fireEvent.press(screen.getByRole('button', { name }))));
const wait = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const open = async () => {
  jest.useFakeTimers();
  await renderRoutes({ index: Home }, '/');
  await act(() => posted());
  await wait(100);
};

beforeEach(() => {
  resetMe();
  copied.mockClear();
  useMe.setState({ owner: true, link: '' });
  usePageLive.setState({ open: false, seen: [] });
});
afterEach(() => jest.useRealTimers());

it('comes once, after the first recipe, with the link to copy', async () => {
  await open();
  expect(title()).toBeOnTheScreen();
  expect(screen.getByText('cookwithsalt.com/you')).toBeOnTheScreen();
  expectAccessiblePressables();
  await press('Copy link');
  expect(copied).toHaveBeenCalledWith('https://cookwithsalt.com/you');
  expect(screen.getByRole('button', { name: 'Copied' })).toBeOnTheScreen();
  await wait(2100);
  expect(screen.getByRole('button', { name: 'Copy link' })).toBeOnTheScreen();

  await act(async () => usePageLive.setState({ open: false }));
  await act(() => posted());
  expect(title()).toBeNull();
});

it('stays away while that person’s page isn’t on the web', async () => {
  useMe.setState({ owner: false });
  await open();
  expect(title()).toBeNull();
  expect(useMe.getState().link).toBe('you');
});

it('changes the link, and says what’s wrong while you type', async () => {
  await open();
  await press('Change link');
  const field = () => screen.getByLabelText('Your link');
  await fireEvent.changeText(field(), 'Maria');
  expect(field().props.value).toBe('maria');
  await wait(500);
  expect(screen.getByText(/^Somebody has that one/)).toBeOnTheScreen();
  await fireEvent.changeText(field(), 'my--link');
  await wait(500);
  expect(screen.getByText(/^Use 2 to 30 letters/)).toBeOnTheScreen();
  // Only the server knows this one.
  await fireEvent.changeText(field(), 'support');
  await wait(500);
  await press('Save link');
  expect(screen.getByText(/^Salt needs that one/)).toBeOnTheScreen();
  await fireEvent.changeText(field(), 'my kitchen');
  await press('Save link');
  expect(useMe.getState().link).toBe('my-kitchen');
  expect(screen.getByText('cookwithsalt.com/my-kitchen')).toBeOnTheScreen();
  expect(screen.getByText(/^Your old link still/)).toBeOnTheScreen();
});

it('is under your name, one tap to copy, for those whose page is on the web', async () => {
  useMe.setState({ link: 'dana' });
  await renderRoutes({ index: ProfileScreen });
  await press('Copy your link, cookwithsalt.com/dana');
  expect(copied).toHaveBeenCalledWith('https://cookwithsalt.com/dana');
  await act(async () => useMe.setState({ owner: false }));
  expect(screen.queryByRole('button', { name: /^Copy your link/ })).toBeNull();
});
