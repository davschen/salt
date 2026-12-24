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
/** In the phone's own picker, which lies over what you tap. */
const pick = async (label: string, day: number, h: number, m = 0) => {
  await fireEvent(screen.getByLabelText(label), 'valueChange', {}, new Date(at(day, h, m)));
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
  await press(/^Rest until/);
  // The first work settles the time; from then on it's compared with that.
  expect(cook().readyAt).toBe(at(22, 18, 55));
});

it('asks for a schedule first when it runs into the night', async () => {
  await open(at(22, 20));
  await press('Set schedule');
  // The first dinner it can make: the title says it, to who can see it, and the picker to who can't.
  const title = (words: string) => screen.getByText(words, { includeHiddenElements: true });
  expect(title('Tomorrow')).toBeTruthy();
  expect(title('7:00 PM')).toBeTruthy();
  expect(screen.getByText('Ready at 7:00 PM')).toBeTruthy();
  expect(screen.getAllByText(/^Start at /).length).toBeGreaterThan(0);
  expect(screen.getAllByText(/^Rest /).length).toBeGreaterThan(0);
  expect(screen.getByText('Fold 4 times')).toBeTruthy();
  // All on one day: it's in the title, so no header says it again.
  expect(screen.queryByRole('header', { name: 'Tomorrow' })).toBeNull();
  expectAccessiblePressables();

  // By the quarter hour, and only what works: the phone rolls back from the rest.
  const { minuteInterval, minimumDate, maximumDate } = screen.getByLabelText('Ready at').props;
  expect(minuteInterval).toBe(15);
  expect(minimumDate.getTime()).toBeGreaterThan(at(23, 12));
  expect(maximumDate.getTime()).toBeLessThan(at(24, 0));
  await pick('Ready at', 23, 19, 15);
  expect(title('7:15 PM')).toBeTruthy();
  expect(screen.getByText('Ready at 7:15 PM')).toBeTruthy();
  await pick('Ready at', 23, 19);
  await pick('Day', 24, 0);
  expect(title('Thu, 12/24')).toBeTruthy();
  expect(screen.getByText('Ready at 7:00 PM')).toBeTruthy();
  await pick('Day', 23, 0);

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
  expect(screen.getByText('Fri, 12/25', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByText(/^Ready at (1|2):\d\d PM$/)).toBeTruthy();
});

it('goes by the day over a long rest, whose start can move', async () => {
  await open(at(22, 14), 'r-pizza');
  await press('Set schedule');
  expect(screen.getByRole('header', { name: 'Today' })).toBeTruthy();
  expect(screen.getByRole('header', { name: 'Fri, 12/25' })).toBeTruthy();
  expect(screen.getByText('Rest about 3 days')).toBeTruthy();
  expect(screen.getByText('Start at 7:30 PM')).toBeTruthy();
  await pick('Edit start time', 22, 20);
  // Its other steps follow; when it's ready stays.
  expect(screen.getByText('Start at 8:00 PM')).toBeTruthy();
  expect(screen.getByText('Start at 9:15 PM')).toBeTruthy();
  expect(screen.getByText('Ready at 7:00 PM')).toBeTruthy();
  await press('Set schedule');
  const saved = useCookStore.getState().cooks['r-pizza'];
  expect(Object.values(saved.begins!)).toEqual([20 * 60]);
  expect(saved.reminders).toMatchObject([{ at: at(22, 20) }]);
});

it('is the overview’s timeline too: what’s done, where you are, and what’s to come', async () => {
  const now = at(22, 14, 40);
  useCookStore.setState({
    cooks: {
      [ID]: {
        ...{ step: 2, rounds: { 2: 1 }, serves: 8, finished: [1], readyAt: at(22, 19) },
        ...{ at: now, times: { '1-0': { worked: at(22, 12, 15) } } },
        timers: [
          {
            ...{ id: '2-1', step: 2, round: 1, label: 'Dough', total: 45 * 60_000 },
            ...{ endsAt: at(22, 15, 4), notice: { title: '', body: '' } },
          },
        ],
      },
    },
  });
  await open(now);
  // Done is folded up, and a tap shows its step.
  expect(screen.getByText('Done at 12:15 PM')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Step 1, done/ })).toBeNull();
  await press(/^Mix/);
  expect(screen.getByRole('button', { name: /^Step 1, done/ })).toBeTruthy();
  // Each fold has its own section; you're in the rest after the second.
  for (const name of ['First fold', 'Second fold', 'Third fold', 'Fourth fold'])
    expect(screen.getByText(name)).toBeTruthy();
  expect(screen.getByText(/^Rest, 2\d:\d\d left$/)).toBeTruthy();
  expect(screen.getAllByLabelText(/^You’re here/)).toHaveLength(1);
  expect(screen.getByLabelText(/^You’re here\. Rest, 2\d minutes left$/)).toBeTruthy();
  // A step still opens.
  await press(/^Step 3\. /);
  expect(screen.getByText('Step 3 of 6')).toBeTruthy();
});
