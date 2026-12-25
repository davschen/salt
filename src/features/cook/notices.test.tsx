/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { Text } from 'react-native';

import { useMe } from '@/data';
import { addSchedule, setSchedule } from '@/lib/cook-schedule';
import { updateCook, useCookStore } from '@/lib/cooks';
import { useStarts } from '@/lib/starts';
import { addMinute } from '@/lib/timers';

import { renderRoutes, resetMe } from '../../../test/render';
import { CookScreen } from './cook-screen';
import { CookNotices } from './notices';

type Scheduled = {
  identifier: string;
  content: { title: string; body: string; data: object };
  trigger: { date: number };
};
const phone = Notifications as unknown as {
  scheduled: Map<string, Scheduled>;
  tap: (response: unknown) => void;
};
const waiting = () => [...phone.scheduled.values()];

const ID = 'r-focaccia';
const MIN = 60_000;
const settle = (ms = 600) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const press = async (name: string | RegExp) => {
  await fireEvent.press(screen.getByRole('button', { name }));
  await settle();
};

const Home = () => (
  <>
    <Text>Home</Text>
    <CookNotices />
  </>
);
const Screen = () => (
  <>
    <CookScreen />
    <CookNotices />
  </>
);

beforeEach(() => {
  resetMe();
  useCookStore.setState({ cooks: {} });
  useStarts.setState({ starts: [] });
  useMe.setState({ calendar: [] });
  phone.scheduled.clear();
  // Midday: in the evening the focaccia asks for a schedule first.
  jest.useFakeTimers({ now: new Date(2026, 11, 22, 12) });
  jest.mocked(Notifications.requestPermissionsAsync).mockClear();
  jest.mocked(Notifications.scheduleNotificationAsync).mockClear();
});
afterEach(() => jest.useRealTimers());

const open = async (url = `/cook/${ID}`) => {
  await renderRoutes({ index: Home, 'cook/[id]': Screen }, url);
  await settle(1000);
};

it('follows a timer: pause, a minute more, finishing early and stopping', async () => {
  await open();
  await press('Go to step 1');
  const from = Date.now();
  await press(/^Rest until/);
  expect(waiting()).toHaveLength(1);
  expect(waiting()[0].content).toMatchObject({
    title: 'Time to fold',
    body: 'Same-day focaccia, step 1',
    data: { recipeId: ID, step: 1 },
  });
  expect(waiting()[0].trigger.date).toBe(from + 45 * MIN);

  await act(async () => addMinute(ID, '1-0'));
  await settle();
  expect(waiting().map((n) => n.trigger.date)).toEqual([from + 46 * MIN]);
  await press('Pause');
  expect(waiting()).toHaveLength(0);
  await press('Resume');
  expect(waiting()).toHaveLength(1);
  await press('Finish early');
  expect(waiting()).toHaveLength(0);

  // Step 2's first fold, then the whole cook is stopped.
  await press(/^Rest until/);
  expect(waiting()[0].content.title).toBe('Time for the second fold');
  await act(async () => useCookStore.setState({ cooks: {} }));
  await settle();
  expect(waiting()).toHaveLength(0);
});

it('asks at the first timer, not before, and timers run without a yes', async () => {
  jest
    .mocked(Notifications.getPermissionsAsync)
    .mockResolvedValue({ status: 'undetermined', granted: false } as never);
  jest.mocked(Notifications.requestPermissionsAsync).mockImplementation(async () => {
    const no = { status: 'denied', granted: false } as never;
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(no);
    return no;
  });
  await open();
  await press('Go to step 1');
  expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  await press(/^Rest until/);
  expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(waiting()).toHaveLength(0);
  expect(screen.getByText('While you wait')).toBeTruthy();
  jest
    .mocked(Notifications.getPermissionsAsync)
    .mockResolvedValue({ status: 'granted', granted: true } as never);
});

it('opens cook mode on the step a tapped notification is about', async () => {
  useCookStore.setState({
    cooks: {
      [ID]: {
        ...{ step: 4, rounds: {}, serves: 8, finished: [], timers: [], readyAt: null },
        at: Date.now(),
      },
    },
  });
  await open('/');
  const tap = async (step: number) => {
    await act(async () =>
      phone.tap({ notification: { request: { content: { data: { recipeId: ID, step } } } } }),
    );
    await settle(1000);
  };
  await tap(3);
  expect(screen.getByText('Step 3 of 6')).toBeTruthy();
  // Already cooking: it moves there.
  await tap(1);
  expect(screen.getByText('Step 1 of 6')).toBeTruthy();
});

it('opens the Overview when it’s time to start something planned, and nothing once it’s over', async () => {
  await open('/');
  const tap = async () => {
    await act(async () =>
      phone.tap({ notification: { request: { content: { data: { recipeId: ID, step: 1 } } } } }),
    );
    await settle(1000);
  };
  await tap();
  expect(screen.getByText('Home')).toBeOnTheScreen();
  const at = Date.now() + 10 * MIN;
  const words = { title: 'Time to start', body: '' };
  useStarts.setState({
    starts: [{ recipeId: ID, readyAt: at + 420 * MIN, step: 1, at, ...words }],
  });
  await tap();
  expect(screen.getByRole('button', { name: 'Go to step 1' })).toBeOnTheScreen();
  expect(useCookStore.getState().cooks[ID]?.step ?? null).toBeNull();
});

describe('what’s on the calendar', () => {
  const at = (day: number, h: number) => new Date(2026, 11, day, h).getTime();
  const recipe = { id: ID, serves: 8 };
  const starts = () => waiting().map((n) => [n.content.title, new Date(n.trigger.date).getDate()]);

  it('reminds you to start, and follows it when it’s moved or taken off', async () => {
    await open('/');
    await act(async () => addSchedule(recipe, { readyAt: at(25, 19) }));
    await settle();
    expect(starts()).toEqual([['Time to start', 25]]);
    expect(waiting()[0].content.body).toMatch(/^Same-day focaccia, ready by 7:00/);
    const [{ id }] = useMe.getState().calendar;

    await act(async () => useMe.getState().planEntry(id, { day: '2026-12-27' }));
    await settle();
    expect(starts()).toEqual([['Time to start', 27]]);
    // Adding again moves it: there's one plan.
    await act(async () => addSchedule(recipe, { readyAt: at(26, 18) }));
    await settle();
    expect(useMe.getState().calendar).toMatchObject([{ id, day: '2026-12-26' }]);
    expect(starts()).toEqual([['Time to start', 26]]);

    await act(async () => useMe.getState().removeEntry(id));
    await settle();
    expect(waiting()).toHaveLength(0);
  });

  it('stops once you’re at it, but not for another day', async () => {
    await open('/');
    await act(async () => {
      addSchedule(recipe, { readyAt: at(25, 19) });
      const later = useMe.getState().addToCalendar(ID);
      useMe.getState().planEntry(later, { day: '2026-12-30' });
    });
    await settle();
    expect(starts()).toEqual([
      ['Time to start', 25],
      ['Time to start', 30],
    ]);
    await act(async () => updateCook(ID, 8, () => ({ finished: [1], readyAt: at(25, 19) })));
    await settle();
    expect(starts()).toEqual([['Time to start', 30]]);
    // Changed while you cook: the cook and the day it's for, not the other one.
    await act(async () => setSchedule(recipe, { readyAt: at(25, 20) }));
    expect(useCookStore.getState().cooks[ID].readyAt).toBe(at(25, 20));
    expect(useMe.getState().calendar.map((e) => e.day)).toEqual(['2026-12-25', '2026-12-30']);
    expect(useMe.getState().calendar[0].readyAt).toBe(new Date(at(25, 20)).toISOString());
  });

  it('keeps what you pick without it on the phone, with no reminder', async () => {
    await open('/');
    await act(async () => setSchedule(recipe, { readyAt: at(25, 19), begins: { 1: 600 } }));
    await settle();
    expect(useMe.getState().calendar).toEqual([]);
    expect(useCookStore.getState().cooks[ID]).toMatchObject({
      ...{ readyAt: at(25, 19), begins: { 1: 600 } },
    });
    expect(waiting()).toHaveLength(0);
  });

  it('takes over a schedule from before', async () => {
    const reminders = [{ step: 1, at: at(26, 12), title: 'Time to start', body: '' }];
    updateCook(ID, 8, () => ({ readyAt: at(26, 18), reminders, agreed: true }));
    useMe.setState({
      calendar: [{ id: 'e', recipeId: ID, day: '2026-12-25', meal: 'dinner', createdAt: '' }],
    });
    await open('/');
    expect(useMe.getState().calendar[0].day).toBe('2026-12-26');
    expect(starts()).toEqual([['Time to start', 26]]);
    expect(useCookStore.getState().cooks[ID].agreed).toBeUndefined();
  });
});
