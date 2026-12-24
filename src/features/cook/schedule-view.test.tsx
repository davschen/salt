/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';

import { useMe } from '@/data';
import { useCookStore } from '@/lib/cooks';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { CookScreen } from './cook-screen';

const ID = 'r-focaccia';
const cook = () => useCookStore.getState().cooks[ID];
/** Tuesday the 22nd. */
const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m).getTime();

const settle = () =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(600);
  });
const press = async (name: string | RegExp) => {
  await fireEvent.press(screen.getByRole('button', { name }));
  await settle();
};
const open = async (now: number) => {
  jest.useFakeTimers({ now });
  await renderRoutes({ index: () => null, 'cook/[id]': CookScreen }, `/cook/${ID}`);
  await settle();
  await settle();
};

beforeEach(() => {
  resetMe();
  useCookStore.setState({ cooks: {} });
});
afterEach(() => jest.useRealTimers());

it('says when it’s ready, and starts as usual, when it can be done today', async () => {
  await open(at(22, 12));
  expect(screen.getByText('Ready at 6:55 PM')).toBeTruthy();
  expect(screen.getByText('If you start now')).toBeTruthy();
  // No times for the steps.
  expect(screen.queryByText(/^Step 1 · /)).toBeNull();
  await press('Go to step 1');
  await press('Start 45 min');
  // The first work settles the time; from then on it's compared with that.
  expect(cook().readyAt).toBe(at(22, 18, 55));
});

it('asks for a schedule first when it runs into the night', async () => {
  await open(at(22, 20));
  await press('Set schedule');
  // The first dinner it can make, and only what that means.
  const start = 'Start by, Wed 12:00 PM';
  expect(screen.getByLabelText(start)).toBeTruthy();
  expect(screen.getByLabelText('Cooking, 1 h 25 min')).toBeTruthy();
  expect(screen.getByLabelText('Resting, 5 h 30 min')).toBeTruthy();
  expect(screen.queryByText(/Fold dough/)).toBeNull();
  expectAccessiblePressables();

  // Not by half past nine: it offers the earliest half hour that works.
  await press('9:30 AM, can’t be ready by then');
  expect(screen.getByText('It can’t be ready by then. The earliest is Wed 2:00 PM.')).toBeTruthy();
  expect(screen.queryByLabelText(/^Start by/)).toBeNull();
  await press('Use Wed 2:00 PM');
  await press('7:00 PM');
  expect(screen.getByLabelText(start)).toBeTruthy();

  await press('Set schedule');
  expect(screen.getByText('Ready at Wed 7:00 PM')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Go to step 1' })).toBeTruthy();
  expect(cook().readyAt).toBe(at(23, 19));
  // Reminded once, to start.
  expect(cook().reminders).toMatchObject([
    { title: 'Time to start', body: 'Same-day focaccia, ready by 7:00 PM', at: at(23, 12) },
  ]);
});

it('says when running late moves the time', async () => {
  useCookStore.setState({
    cooks: {
      [ID]: {
        ...{ step: 2, rounds: { 2: 1 }, serves: 8, finished: [1], readyAt: at(22, 19) },
        ...{ at: at(22, 14, 40) },
        timers: [
          {
            ...{ id: '2-1', step: 2, round: 1, label: 'Dough', total: 45 * 60_000 },
            ...{ endsAt: at(22, 15, 25), notice: { title: '', body: '' } },
          },
        ],
      },
    },
  });
  await open(at(22, 14, 40));
  expect(screen.getByText('Ready at 7:25 PM')).toBeTruthy();
  expect(screen.getByText('Instead of 7:00 PM')).toBeTruthy();
});

it('opens on the time it’s planned for in your calendar', async () => {
  useMe.setState({
    calendar: [
      { ...{ id: 'e', recipeId: ID, day: '2026-12-25', meal: 'lunch' }, createdAt: '2026-12-20' },
    ],
  });
  await open(at(22, 20));
  await press('Set schedule');
  expect(screen.getByLabelText('12:30 PM, can’t be ready by then')).toBeSelected();
  // Its rests are too short to start the evening before, and 5:35 AM is too early.
  expect(screen.getByText('It can’t be ready by then. The earliest is Fri 2:00 PM.')).toBeTruthy();
  expect(screen.getByLabelText('Wed, Dec 23, can’t be ready by then')).toBeTruthy();
});
