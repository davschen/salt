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
/** A choice in the picker that's open. */
const pick = async (words: string) => {
  await fireEvent.press(screen.getByRole('radio', { name: words }));
  await settle();
};
const open = async (now: number, id = ID) => {
  jest.useFakeTimers({ now });
  await renderRoutes({ index: () => null, 'cook/[id]': CookScreen }, `/cook/${id}`);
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
  // The first dinner it can make, said by the title.
  expect(screen.getByRole('button', { name: 'Day, Tomorrow' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Time, 7:00 PM' })).toBeTruthy();
  expect(screen.getByText('Ready at 7:00 PM')).toBeTruthy();
  expect(screen.getAllByText(/^Start at /).length).toBeGreaterThan(0);
  expect(screen.getAllByText(/^Rest /).length).toBeGreaterThan(0);
  expect(screen.getByText('Fold every 45 min, 4 times')).toBeTruthy();
  // All on one day: it's in the title, so no header says it again.
  expect(screen.queryByRole('header', { name: 'Tomorrow' })).toBeNull();
  expectAccessiblePressables();

  // The phone's wheels: the plan follows at once, and what can't be rolls back to the nearest that can.
  await press('Time, 7:00 PM');
  await pick('15');
  expect(screen.getByText('Ready at 7:15 PM')).toBeTruthy();
  await pick('AM');
  expect(screen.queryByText('Ready at 7:15 AM')).toBeNull();
  await pick('PM');
  await pick('7');
  await pick('00');
  // A tap beside it closes it.
  await press('Close the picker');
  expect(screen.queryByRole('radio')).toBeNull();
  // Its calendar.
  await press('Day, Tomorrow');
  const turnTo = async (day: number) => {
    await fireEvent(screen.getByLabelText('Day'), 'dateChange', new Date(at(day, 12)));
    await settle();
  };
  await turnTo(24);
  expect(screen.getByRole('button', { name: 'Day, Thu, 12/24' })).toBeTruthy();
  await turnTo(23);
  await press('Close the picker');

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
  // Its rests are too short to start the evening before: the nearest that works that day.
  expect(screen.getByRole('button', { name: 'Day, Fri, 12/25' })).toBeTruthy();
  expect(screen.getByRole('button', { name: /^Time, (1|2):\d\d PM$/ })).toBeTruthy();
});

it('goes by the day over a long rest, whose start can move', async () => {
  await open(at(22, 14), 'r-pizza');
  await press('Set schedule');
  expect(screen.getByRole('header', { name: 'Today' })).toBeTruthy();
  expect(screen.getByRole('header', { name: 'Fri, 12/25' })).toBeTruthy();
  expect(screen.getByText('Rest about 3 days')).toBeTruthy();
  expect(screen.getByText('Start at 7:30 PM')).toBeTruthy();
  await press('Edit start time');
  await pick('8');
  await pick('00');
  // Its other steps follow; when it's ready stays.
  expect(screen.getByText('Start at 8:00 PM')).toBeTruthy();
  expect(screen.getByText('Start at 9:15 PM')).toBeTruthy();
  expect(screen.getByText('Ready at 7:00 PM')).toBeTruthy();
  await press('Close the picker');
  expect(screen.queryByRole('radio')).toBeNull();
  await press('Set schedule');
  const saved = useCookStore.getState().cooks['r-pizza'];
  expect(Object.values(saved.begins!)).toEqual([20 * 60]);
  expect(saved.reminders).toMatchObject([{ at: at(22, 20) }]);
});
