/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { Text } from 'react-native';

import { useMe } from '@/data';
import { AddSheet } from '@/lib/add-drawer';
import { useCalendarFlow } from '@/lib/calendar-flow';
import { useCookStore } from '@/lib/cooks';
import { useStarts } from '@/lib/starts';

import { renderRoutes, resetMe } from '../../../test/render';
import { ContinueBar } from './continue-bar';
import { CookNotices } from './notices';

const ID = 'r-focaccia';
const DRAWER = 'You missed the start. Tap a new day';
const phone = Notifications as unknown as { tap: (response: unknown) => void };
const at = (h: number) => new Date(2026, 11, 22, h).getTime();
const settle = (ms = 600) => act(async () => jest.advanceTimersByTimeAsync(ms));
const button = (name: string | RegExp) => screen.queryByRole('button', { name });
const press = async (name: string | RegExp) => {
  await fireEvent.press(screen.getByRole('button', { name }));
  await settle();
};
const tap = async (data: object) => {
  await act(async () =>
    phone.tap({ notification: { request: { content: { data: { recipeId: ID, ...data } } } } }),
  );
  await settle();
};

const page = (name: string) =>
  function Page() {
    return (
      <>
        <Text>{name}</Text>
        <ContinueBar />
        <CookNotices />
        <AddSheet />
      </>
    );
  };
const routes = {
  index: page('Home'),
  calendar: page('Calendar'),
  profile: page('Profile'),
  'cook/[id]': page('Cook mode'),
};
/** Seven hours, for dinner at seven: it should have been started at noon. */
const open = async (hour: number, path = '/') => {
  jest.useFakeTimers({ now: at(hour) });
  await renderRoutes(routes, path);
  await settle();
  await settle();
};

beforeEach(() => {
  resetMe();
  useCookStore.setState({ cooks: {}, ended: {} });
  useStarts.setState({ starts: [] });
  useCalendarFlow.setState({ entryId: null, drawer: false });
  useMe.setState({
    calendarRead: true,
    calendar: [{ id: 'e', recipeId: ID, day: '2026-12-22', meal: 'dinner', createdAt: '' }],
  });
});
afterEach(() => jest.useRealTimers());

describe('the bar', () => {
  it.each([
    ['Home', '/'],
    ['Calendar', '/calendar'],
    ['Profile', '/profile'],
  ])('opens the drawer over %s for a start you missed', async (name, path) => {
    await open(18, path);
    await press(/^You missed the start/);
    expect(screen.getByText(DRAWER)).toBeOnTheScreen();
    expect(screen.getByText(name)).toBeOnTheScreen();
    expect(screen).toHavePathname(path);
    // Closed without another day, it still asks.
    await press('Done');
    expect(useCalendarFlow.getState().drawer).toBe(false);
    expect(button(/^You missed the start/)).toBeOnTheScreen();
  });

  it('is gone with another day', async () => {
    await open(18);
    await press(/^You missed the start/);
    await press(/^Wed, Dec 23/);
    await press('Done');
    expect(button(/^You missed the start/)).toBeNull();
  });

  it('takes the earliest time today, then says when to start, and that opens cook mode', async () => {
    await open(16);
    await press(/^You missed the start/);
    await press(/^Tue, Dec 22, today/);
    await press(/^Use \d/);
    await press('Done');
    expect(useMe.getState().calendar[0].day).toBe('2026-12-22');
    expect(button(/^You missed the start/)).toBeNull();
    await press(/^(Time to start|Start (in|by))/);
    expect(screen).toHavePathname(`/cook/${ID}`);
  });

  it('opens cook mode while there’s still time', async () => {
    await open(12);
    await press(/^(Time to start|Start (in|by)|Running late)/);
    expect(screen).toHavePathname(`/cook/${ID}`);
    expect(useCalendarFlow.getState().drawer).toBe(false);
  });
});

describe('the notification', () => {
  const start = { step: 1, timer: false };

  it('opens the drawer once it’s too late', async () => {
    await open(18);
    await tap(start);
    expect(screen.getByText(DRAWER)).toBeOnTheScreen();
    expect(screen).toHavePathname('/');
  });

  it('opens cook mode in time', async () => {
    await open(12);
    await tap(start);
    expect(screen).toHavePathname(`/cook/${ID}`);
    expect(useCalendarFlow.getState().drawer).toBe(false);
  });

  it('waits for the calendar when it’s what opened the app', async () => {
    const { calendar } = useMe.getState();
    const kept = { recipeId: ID, readyAt: at(19), step: 1, at: at(12), title: '', body: '' };
    useStarts.setState({ starts: [kept] });
    useMe.setState({ calendarRead: false, calendar: [] });
    await open(18);
    await tap(start);
    expect(screen).toHavePathname('/');
    expect(useCalendarFlow.getState().drawer).toBe(false);
    await act(async () => useMe.setState({ calendarRead: true, calendar }));
    await settle();
    expect(screen.getByText(DRAWER)).toBeOnTheScreen();
    expect(screen).toHavePathname('/');
  });

  it('doesn’t wait forever without a connection', async () => {
    const kept = { recipeId: ID, readyAt: at(19), step: 1, at: at(12), title: '', body: '' };
    useStarts.setState({ starts: [kept] });
    useMe.setState({ calendarRead: false, calendar: [] });
    await open(18);
    await tap(start);
    await settle(5000);
    expect(screen).toHavePathname(`/cook/${ID}`);
  });
});
