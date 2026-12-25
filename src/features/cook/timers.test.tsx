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
const pass = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
/** Then a moment for what a timer at its end sets off, one thing after another. */
const wait = async (minutes: number) => {
  await pass(minutes * MIN);
  for (let i = 0; i < 5; i += 1) await pass(150);
};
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
      expect(screen.getByText('Done')).toBeTruthy();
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

it('fills the screen and goes back, also by itself when the timer’s done', async () => {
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
  await wait(0.01);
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

  const DOUGH = () => [timer(1, 'Dough', 5 * MIN)];
  const done = () => screen.queryByRole('button', { name: '+1 min' });
  const ringer = () =>
    jest.mocked(createAudioPlayer).mock.results[0].value as { remove: jest.Mock };
  const root = () => screen.getByRole('button', { name: 'Overview' });

  it('takes you to a step that’s done, and back to your place when you finish it', async () => {
    await start(DOUGH());
    expect(createAudioPlayer).not.toHaveBeenCalled();
    await wait(5.1);
    expect(createAudioPlayer).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Step 1 of 6')).toBeTruthy();
    expect(screen.getByLabelText('Rest, done')).toBeTruthy();
    expect(screen.getByText(/^\d+ sec ago$/)).toBeTruthy();
    // No way back to its video, and nothing to pause.
    expect(screen.queryByRole('button', { name: 'Show the video' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    expect(cook().step).toBe(4);
    expect(ringer().remove).not.toHaveBeenCalled();
    await fireEvent(root(), 'touchStart', { nativeEvent: { touches: [{}] } });
    expect(ringer().remove).toHaveBeenCalled();
    await press('Finish step 1');
    expect(screen.getByText('Step 4 of 6')).toBeTruthy();
    // An ordinary step again.
    await press('Previous step');
    await press('Previous step');
    await press('Previous step');
    expect(screen.getByText('Step 1 of 6')).toBeTruthy();
    expect(done()).toBeNull();
    expect(screen.getByRole('button', { name: /^(Pause|Play)$/ })).toBeTruthy();
  });

  it('takes no tap on the big button for the first half second', async () => {
    await start(DOUGH());
    await wait(4.9);
    for (let i = 0; i < 80 && !done(); i += 1) await pass(100);
    await fireEvent.press(screen.getByRole('button', { name: 'Finish step 1' }));
    expect(cook().finished).toEqual([]);
    await pass(500);
    await press('Finish step 1');
    expect(cook().finished).toEqual([1]);
  });

  it('takes you there from the Overview', async () => {
    await start(DOUGH());
    await press('Overview');
    await wait(5.1);
    expect(done()).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Finish step 1' })).toBeTruthy();
    expect(cook().step).toBe(4);
    // Once: the Overview stays when you go there again.
    await press('Overview');
    await wait(1);
    expect(screen.getAllByRole('button', { name: 'Back to step 4' }).length).toBeGreaterThan(0);
  });

  it('waits for your finger, and for a sheet', async () => {
    await start(DOUGH());
    await wait(4.9);
    await fireEvent(root(), 'touchStart', { nativeEvent: { touches: [{}] } });
    await wait(0.1);
    expect(done()).toBeNull();
    await fireEvent(root(), 'touchEnd', { nativeEvent: { touches: [] } });
    await wait(0.01);
    expect(done()).toBeTruthy();
    await press('+1 min');
    expect(done()).toBeNull();
    expect(screen.getByRole('button', { name: 'Show the video' })).toBeTruthy();
    await press('Back to step 4');
    // Asking about a step.
    await press('Ask about this step');
    await wait(1.1);
    expect(screen.getByText('Step 4 of 6')).toBeTruthy();
    expect(done()).toBeNull();
  });

  it('goes from one that’s done to the next, then to your place', async () => {
    await start([timer(1, 'Dough', 5 * MIN), timer(6, 'Cooling', 5 * MIN)]);
    await wait(5.1);
    expect(screen.getByText('Step 1 of 6')).toBeTruthy();
    await press('Finish step 1');
    expect(screen.getByText('Step 6 of 6')).toBeTruthy();
    expect(done()).toBeTruthy();
    await press('Finish step 6');
    expect(screen.getByText('Step 4 of 6')).toBeTruthy();
  });

  it('starts the next round, with the video back', async () => {
    await start([timer(2, 'Dough', 5 * MIN)]);
    await wait(5.1);
    expect(done()).toBeTruthy();
    await press('Fold 2 of 4');
    expect(done()).toBeNull();
    expect(cook()).toMatchObject({ step: 2, rounds: { 2: 1 }, timers: [] });
    expect(screen.getByRole('button', { name: /^(Pause|Play)$/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Rest until/ })).toBeTruthy();
  });

  it('lets you look around, with a pill as the way back', async () => {
    await start(DOUGH());
    await wait(5.1);
    await press('Next step, to look');
    await wait(1);
    expect(screen.getByText('Step 2 of 6')).toBeTruthy();
    await press('Rest, done');
    expect(screen.getByText('Step 1 of 6')).toBeTruthy();
    expect(done()).toBeTruthy();
  });

  it('stops ringing by itself after two minutes', async () => {
    await start(DOUGH());
    await wait(5);
    await wait(2.1);
    expect(ringer().remove).toHaveBeenCalled();
    expect(screen.getByText('2 min ago')).toBeTruthy();
  });
});
