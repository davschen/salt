/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';
import { createAudioPlayer } from 'expo-audio';

import { useCookStore, type CookTimer } from '@/lib/cooks';

import { renderRoutes, resetMe } from '../../../test/render';
import { CookAlarm } from './alarm';
import { CookScreen } from './cook-screen';

const MIN = 60_000;
const ID = 'r-focaccia';
/** Taps a button, then lets the words and video finish swapping. */
const press = async (name: string | RegExp) => {
  await fireEvent.press(screen.getByRole('button', { name }));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(600);
  });
};
const wait = (minutes: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(minutes * MIN);
  });
const cook = () => useCookStore.getState().cooks[ID];

const Screen = () => (
  <>
    <CookScreen />
    <CookAlarm />
  </>
);

beforeEach(() => {
  resetMe();
  useCookStore.setState({ cooks: {} });
  // Midday: in the evening the focaccia asks for a schedule first.
  jest.useFakeTimers({ now: new Date(2026, 11, 22, 12) });
  jest.mocked(createAudioPlayer).mockClear();
});
afterEach(() => jest.useRealTimers());

async function open() {
  await renderRoutes({ index: () => null, 'cook/[id]': Screen }, `/cook/${ID}`);
  await act(async () => {
    await jest.advanceTimersByTimeAsync(1000);
  });
}

it('plays the focaccia from start to finish', async () => {
  await open();
  await press('Go to step 1');
  expect(screen.getByText('Step 1 of 6')).toBeTruthy();
  // The time in the video, on a step with a timer too, which you can't skip.
  expect(screen.getByText(/^0:\d\d \/ 0:\d\d$/)).toBeTruthy();
  expect(screen.queryByText('Skip timer')).toBeNull();
  // Mix, then 45 minutes; garlic oil can be made meanwhile, and is only offered.
  await press(/^Rest until/);
  expect(screen.getByText('45:00')).toBeTruthy();
  expect(screen.getByText('While you wait')).toBeTruthy();
  expect(screen.getByText('Step 1 of 6')).toBeTruthy();
  await wait(45);
  await press('Finish step 1');

  // Four folds; each wait starts when you tap, not when the last one ended.
  for (const [i, length] of ['45 min', '45 min', '45 min', '1h'].entries()) {
    expect(screen.getByText(`Fold ${i + 1} of 4`)).toBeTruthy();
    await wait(10);
    const before = Date.now();
    await press(/^Rest until/);
    expect(cook().timers[0].endsAt).toBe(before + cook().timers[0].total);
    await wait(length === '1h' ? 60 : 45);
    if (i < 3) {
      expect(
        screen.getByText(`Time for the ${['second', 'third', 'fourth'][i]} fold`),
      ).toBeTruthy();
      await press(`Fold ${i + 2} of 4`);
    }
  }
  await press('Finish step 2');
  expect(screen.getByText('Step 3 of 6')).toBeTruthy();

  // Pan proof: over an hour says when it's ready.
  await press(/^Rest until/);
  expect(screen.getByText('Rest until')).toBeTruthy();
  await press(/^Step 4\. /);
  expect(screen.getByText('Step 4 of 6')).toBeTruthy();
  // The oil is done, and the bake needs the proof: back to the timer.
  await press('Finish step 4');
  expect(screen.getByText('Step 3 of 6')).toBeTruthy();
  // Done already, it says where it goes instead.
  await press('Next step, to look');
  expect(screen.getByRole('button', { name: 'Back to timer' })).toBeTruthy();
  await press('Back to timer');
  await wait(75);
  // The oil is already made, so it goes past that.
  await press('Finish step 3');
  expect(screen.getByText('Step 5 of 6')).toBeTruthy();
  await press(/^Bake until/);
  await press('Finish early');
  await press(/^Rest until/);
  await press('Finish early');
  expect(screen.getByText(/How did yours\sturn out|Be the first to\sshow/)).toBeTruthy();
});

it('swaps between the timer and the video, both ways', async () => {
  await open();
  await press('Go to step 1');
  await press(/^Rest until/);
  await press('Show the video');
  expect(screen.queryByText('Finish early')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Show the video' })).toBeNull();
  // Its pill, on the big video, is the way back.
  await press(/^Dough, 4/);
  expect(screen.getByRole('button', { name: 'Show the video' })).toBeTruthy();
  expect(screen.queryByText('Timers')).toBeNull();
});

it('fills the screen and goes back, and a timer that rings leads back too', async () => {
  await open();
  await press('Go to step 1');
  await press('Full screen');
  expect(screen.getByRole('button', { name: 'Leave full screen' })).toBeTruthy();
  // Nothing behind it for a screen reader.
  expect(screen.queryByRole('button', { name: 'Overview' })).toBeNull();
  await press('Mute');
  expect(screen.getByRole('button', { name: 'Unmute' })).toBeTruthy();
  await press('Leave full screen');
  expect(screen.queryByRole('button', { name: 'Leave full screen' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Overview' })).toBeTruthy();

  await press(/^Rest until/);
  await press('Show the video');
  await press('Full screen');
  expect(screen.queryByRole('button', { name: /^Dough/ })).toBeNull();
  await wait(45);
  await press('Dough, done');
  expect(screen.queryByRole('button', { name: 'Leave full screen' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Finish step 1' })).toBeTruthy();
});

describe('several timers', () => {
  const timer = (step: number, label: string, ms: number): CookTimer => ({
    ...{
      id: `${step}-0`,
      step,
      round: 0,
      label,
      notice: { title: '', body: '' },
      total: ms,
      endsAt: Date.now() + ms,
    },
  });
  const start = async (timers: CookTimer[]) => {
    useCookStore.setState({
      cooks: {
        [ID]: {
          step: 4,
          rounds: {},
          serves: 8,
          finished: [],
          timers,
          readyAt: null,
          at: Date.now(),
        },
      },
    });
    await open();
    await press('Back to step 4');
  };

  it('shows the soonest two and how many more, and runs them at once', async () => {
    await start([
      timer(1, 'Dough', 30 * MIN),
      timer(5, 'Bread', 10 * MIN),
      timer(6, 'Cooling', 20 * MIN),
    ]);
    expect(screen.getByRole('button', { name: /^Bread, 9:5/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Cooling, 19:5/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Dough, / })).toBeNull();
    await press('1 more timer');

    await press('Pause Bread');
    await wait(1);
    expect(screen.getAllByText(/^9:5/).length).toBeGreaterThan(0);
    expect(cook().timers.find((t) => t.label === 'Dough')?.paused).toBeUndefined();
    await press('Resume Bread');
    // Its row goes to its step.
    await press('Dough, step 1');
    expect(screen.getByText('Step 1 of 6')).toBeTruthy();
  });

  it('opens a banner and rings until tapped when another step is done', async () => {
    await start([timer(1, 'Dough', 5 * MIN)]);
    expect(createAudioPlayer).not.toHaveBeenCalled();
    await wait(5);
    expect(screen.getByText('Time to fold')).toBeTruthy();
    expect(createAudioPlayer).toHaveBeenCalledTimes(1);
    const player = jest.mocked(createAudioPlayer).mock.results[0].value as { remove: jest.Mock };
    expect(player.remove).not.toHaveBeenCalled();
    await press('Go to step 1');
    expect(player.remove).toHaveBeenCalled();
    expect(screen.getByText('Step 1 of 6')).toBeTruthy();
  });

  it('stops ringing by itself after two minutes', async () => {
    await start([timer(1, 'Dough', 5 * MIN)]);
    await wait(5);
    const player = jest.mocked(createAudioPlayer).mock.results[0].value as { remove: jest.Mock };
    await wait(2.1);
    expect(player.remove).toHaveBeenCalled();
    expect(screen.getByText('Time to fold')).toBeTruthy();
  });
});
