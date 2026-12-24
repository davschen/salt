/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { Text } from 'react-native';

import { useCookStore } from '@/lib/cooks';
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
  await press('Start 45 min');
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
  await press('Start 45 min');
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
  await press('Start 45 min');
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
