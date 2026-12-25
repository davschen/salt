/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';

import { useMe } from '@/data';
import { useCookStore } from '@/lib/cooks';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { CookScreen } from './cook-screen';
import { CookNotices } from './notices';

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
/** Opens a day's or a time's button and picks in the phone's own picker. */
const pick = async (name: RegExp, day: number, h: number, m = 0) => {
  await press(name);
  await fireEvent(
    screen.getByLabelText(name.source.replace(/[\\^,]/g, '')),
    'valueChange',
    {},
    new Date(at(day, h, m)),
  );
  await settle();
  // A tap beside it closes it.
  await press(/^Close, /);
};
const button = (name: string | RegExp) => screen.queryByRole('button', { name });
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

const [DAY, TIME, START] = [/^Day,/, /^Ready at,/, /^Start at,/];

it('starts at once when it’s time, for the first dinner it can make', async () => {
  await open(at(22, 12));
  expect(button('Day, Today')).toBeTruthy();
  expect(button('Ready at, 7:00 PM')).toBeTruthy();
  expect(screen.getByText('If you start now')).toBeTruthy();
  expect(button('Add to calendar')).toBeNull();
  await press('Go to step 1');
  await press(/^Rest until/);
  expect(cook().readyAt).toBe(at(22, 19));
});

it('for later you start now or put it on your calendar, which is the same time from then on', async () => {
  await open(at(22, 20));
  // The first dinner it can make.
  expect(button('Day, Tomorrow')).toBeTruthy();
  expect(button('Ready at, 7:00 PM')).toBeTruthy();
  expect(button('Start now')).toBeTruthy();
  expect(button(/^Go to step/)).toBeNull();
  expect(screen.getAllByText(/^Start at /).length).toBeGreaterThan(0);
  expect(screen.getByText('Fourth fold')).toBeTruthy();
  expectAccessiblePressables();

  // By the quarter hour, only what works, and it's saved as you pick.
  await press(TIME);
  const { minuteInterval, minimumDate, maximumDate } = screen.getByLabelText('Ready at').props;
  expect(minuteInterval).toBe(15);
  expect(minimumDate.getTime()).toBeGreaterThan(at(23, 12));
  expect(maximumDate.getTime()).toBeLessThan(at(24, 0));
  await fireEvent(screen.getByLabelText('Ready at'), 'valueChange', {}, new Date(at(23, 19, 15)));
  await press(/^Close, /);
  expect(button('Ready at, 7:15 PM')).toBeTruthy();
  expect(cook().readyAt).toBe(at(23, 19, 15));

  await press('Add to calendar');
  const [entry] = useMe.getState().calendar;
  expect(entry).toMatchObject({ recipeId: ID, day: '2026-12-23', meal: 'dinner' });
  expect(new Date(entry.readyAt!).getTime()).toBe(at(23, 19, 15));
  expect(cook().reminders).toBeUndefined();
  expect(
    screen.getByText(/^On your calendar\. We’ll remind you tomorrow at 12:\d\d PM$/),
  ).toBeTruthy();
  // Nothing needs doing until then.
  expect(screen.getByText('On your calendar')).toBeTruthy();
  expect(button('Add to calendar')).toBeNull();
  expect(button('Start now')).toBeTruthy();

  // Changed here it moves there, and moved there it changes here.
  await pick(DAY, 24, 0);
  expect(useMe.getState().calendar).toHaveLength(1);
  expect(useMe.getState().calendar[0].day).toBe('2026-12-24');
  await act(() => useMe.getState().planEntry(entry.id, { day: '2026-12-25', meal: 'dinner' }));
  expect(button('Day, Fri, 12/25')).toBeTruthy();
  expect(button('Ready at, 7:00 PM')).toBeTruthy();
});

it('starts now instead, and says what it was planned for; the calendar keeps that', async () => {
  useMe.setState({
    calendar: [
      { ...{ id: 'e', recipeId: ID, day: '2026-12-23', meal: 'dinner' }, createdAt: '2026-12-20' },
    ],
  });
  await open(at(22, 14));
  expect(screen.getByText('On your calendar')).toBeTruthy();
  await press('Start now');
  expect(screen.getByText('Step 1 of 6')).toBeTruthy();
  await press('Overview');
  expect(screen.getByText('Instead of tomorrow at 7:00 PM')).toBeTruthy();
  expect(cook().readyAt).toBeLessThan(at(22, 23));
  expect(useMe.getState().calendar[0].day).toBe('2026-12-23');
});

it('starts from now, also late in the evening', async () => {
  await open(at(22, 20));
  await press('Start now');
  await press('Overview');
  // Seven hours, and its rests can't wait for the morning.
  expect(button('Day, Tomorrow')).toBeTruthy();
  expect(button(/^Ready at, [23]:(00|15|30|45) AM$/)).toBeTruthy();
  expect(screen.queryByText('Start at 7:00 AM')).toBeNull();
});

it('gives the one in Anytime its day, and asks to sign in first', async () => {
  useMe.setState({
    signedIn: false,
    calendar: [
      { ...{ id: 'e', recipeId: ID, day: null, meal: 'dinner' }, createdAt: '2026-12-20' },
    ],
  });
  await open(at(22, 20));
  await press('Add to calendar');
  expect(useMe.getState().calendar[0].day).toBeNull();
  await act(() => useMe.setState({ signedIn: true }));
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
  expect(button('Ready at, 7:30 PM')).toBeTruthy();
  // The quarter after 7:25, as its wheels have it.
  expect(screen.getByText('Instead of 7:00 PM')).toBeTruthy();
});

it('opens on the time it’s planned for in your calendar, or the nearest that works', async () => {
  useMe.setState({
    calendar: [
      { ...{ id: 'e', recipeId: ID, day: '2026-12-25', meal: 'lunch' }, createdAt: '2026-12-20' },
    ],
  });
  await open(at(22, 20));
  // Its rests are too short to start the evening before.
  expect(button('Day, Fri, 12/25')).toBeTruthy();
  expect(button(/^Ready at, (1|2):\d\d PM$/)).toBeTruthy();
});

it('goes by the day over a long rest, whose start can move', async () => {
  await open(at(22, 14), 'r-pizza');
  expect(screen.getByRole('header', { name: 'Today' })).toBeTruthy();
  expect(screen.getByRole('header', { name: 'Fri, 12/25' })).toBeTruthy();
  expect(screen.getByText('Rest about 3 days')).toBeTruthy();
  // A time that can change is a button.
  expect(button('Start at, 7:30 PM')).toBeTruthy();
  await pick(START, 22, 20);
  // Its other steps follow; when it's ready stays.
  expect(button('Start at, 8:00 PM')).toBeTruthy();
  expect(screen.getByText('Start at 9:15 PM')).toBeTruthy();
  expect(button('Ready at, 7:00 PM')).toBeTruthy();
  await press('Add to calendar');
  // The start goes with it.
  expect(Object.values(useMe.getState().calendar[0].begins!)).toEqual([20 * 60]);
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

it('says a start that’s now as that, and a screen reader finds its button', async () => {
  await open(at(22, 19, 52), 'r-pizza');
  const now = screen.getByRole('button', { name: 'Start at, Now' });
  for (let up = now.parent; up; up = up.parent) expect(up.props.accessible).not.toBe(true);
  await press(START);
  // The wheels start on the next quarter.
  expect(screen.getByLabelText('Start at').props.value.getTime()).toBe(at(22, 20));
});

describe('a start you missed', () => {
  // Seven hours: at six in the evening it can't be ready for dinner any more.
  const missed = async (id = ID) => {
    useMe.setState({
      calendar: [
        {
          ...{ id: 'e', recipeId: id, day: '2026-12-22', meal: 'dinner' },
          createdAt: '2026-12-20',
        },
      ],
    });
    const Screen = () => (
      <>
        <CookScreen />
        <CookNotices />
      </>
    );
    jest.useFakeTimers({ now: at(22, 18) });
    await renderRoutes({ index: () => null, 'cook/[id]': Screen }, `/cook/${id}`);
    await settle();
    await settle();
  };
  const entry = () => useMe.getState().calendar[0];

  it('closes the steps until the calendar’s drawer gives it another day', async () => {
    await missed();
    expect(screen.getByText('Missed')).toBeTruthy();
    expect(button('Day, Today')).toBeTruthy();
    expect(button('Ready at, 7:00 PM')).toBeTruthy();
    expect(screen.queryByText(/^Start at/)).toBeNull();
    expect(button(/^(Go|Back) to/)).toBeNull();
    expect(button(/^Step \d/)).toBeNull();
    expectAccessiblePressables();

    await press('Reschedule');
    expect(screen.getByText('You missed the start. Tap a new day')).toBeTruthy();
    // Its own day can't be made any more: it says when it can be, and doesn't go to Anytime.
    await press(/^Tue, Dec 22, today/);
    expect(screen.getByText(/^It can’t be ready for dinner/)).toBeTruthy();
    expect(entry().day).toBe('2026-12-22');

    await press(/^Wed, Dec 23/);
    expect(entry()).toMatchObject({ id: 'e', day: '2026-12-23', meal: 'dinner' });
    expect(useMe.getState().calendar).toHaveLength(1);
    expect(screen.getByText(/^Start by tomorrow at/)).toBeTruthy();
    await press('Done');
    expect(screen.queryByText('Missed')).toBeNull();
    expect(screen.getByText('On your calendar')).toBeTruthy();
    expect(button('Start now')).toBeTruthy();
    expect(button('Reschedule')).toBeNull();
  });

  it('takes another day too', async () => {
    await missed();
    await pick(DAY, 25, 0);
    expect(entry().day).toBe('2026-12-25');
    expect(screen.queryByText('Missed')).toBeNull();
  });

  it('or starts now, from now', async () => {
    await missed();
    await press('Start now');
    expect(screen.getByText('Step 1 of 6')).toBeTruthy();
    await press('Overview');
    expect(screen.getByText('Instead of 7:00 PM')).toBeTruthy();
    expect(cook().readyAt).toBeGreaterThan(at(22, 23));
  });
});
