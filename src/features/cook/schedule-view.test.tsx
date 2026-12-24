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
/** A choice in one of the sliding rows. */
const pick = async (words: string) => {
  const [row] = screen.getAllByRole('button', { name: words, includeHiddenElements: true });
  await fireEvent.press(row);
  await settle();
};
const turn = async (row: string, actionName: string) => {
  await fireEvent(screen.getByLabelText(row), 'accessibilityAction', {
    nativeEvent: { actionName },
  });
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
  // The first dinner it can make. Only the plan's two ends have a time.
  const start = 'Start by tomorrow at 12:00 PM';
  expect(screen.getByText(start)).toBeTruthy();
  expect(screen.getByText('Serve at 7:00 PM')).toBeTruthy();
  expect(screen.getAllByText(/^Rest /).length).toBeGreaterThan(0);
  expect(screen.getByText(/Fold every 45 min, 4 times/)).toBeTruthy();
  // Each stretch of cooking says from when to when.
  expect(screen.getAllByText(/^\d+:\d\d.* to \d+:\d\d/).length).toBe(
    screen.getAllByText(/^Cook /).length,
  );
  expectAccessiblePressables();

  // Not by half past nine: it offers the earliest half hour that works, in the timeline's place.
  await pick('9:30 AM');
  expect(screen.getByLabelText('Time').props.accessibilityValue).toEqual({
    text: '9:30 AM, can’t be ready by then',
  });
  expect(
    screen.getByText('It can’t be ready by then. The earliest is tomorrow at 2:00 PM.'),
  ).toBeTruthy();
  expect(screen.queryByText(/^Start by/)).toBeNull();
  await press('Use tomorrow at 2:00 PM');
  expect(screen.getByText('Serve at 2:00 PM')).toBeTruthy();
  // One control for a screen reader: a half hour or a day at a time.
  await turn('Time', 'increment');
  expect(screen.getByText('Serve at 2:30 PM')).toBeTruthy();
  await turn('Day', 'increment');
  expect(screen.getByText(/^Start by Thu/)).toBeTruthy();
  await turn('Day', 'decrement');
  await pick('7:00 PM');
  expect(screen.getByText(start)).toBeTruthy();

  await press('Set schedule');
  expect(screen.getByText('Ready tomorrow at 7:00 PM')).toBeTruthy();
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
  expect(screen.getByLabelText('Time').props.accessibilityValue.text).toMatch(/^12:30 PM, can’t/);
  // Its rests are too short to start the evening before, and 5:35 AM is too early.
  expect(
    screen.getByText('It can’t be ready by then. The earliest is Fri, 12/25, 2:00 PM.'),
  ).toBeTruthy();
  expect(screen.getByLabelText('Day').props.accessibilityValue.text).toMatch(/^Fri, 12\/25/);
});
