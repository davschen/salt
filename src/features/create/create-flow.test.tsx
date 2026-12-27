/// <reference types="jest" />

import 'react-native-gesture-handler/jestSetup';
import * as Clipboard from 'expo-clipboard';
import { act, fireEvent, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Alert, AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useMe, useOnline, usePendingUploads, type Recipe } from '@/data';
import * as data from '@/data/recipes';
import { ME, SAMPLE_RECIPES } from '@/data/sample';
import { source } from '@/data/source';
import { draftScreen, useDrafts } from '@/lib/drafts';
import { newStep, type StepLine } from '@/lib/steps';
import { ToastHost } from '@/ui';

import { HomeScreen } from '../home';
import { PayoutsFlow } from '../payouts';
import { PreviewScreen, RecipeFeed, RecipeLayers } from '../recipe';
import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import type { SplitLine } from '../../../supabase/functions/_shared/split-stream';
import { CameraRollScreen } from './camera-roll-screen';
import { useDraft } from './draft-store';
import { OverviewScreen } from './overview-screen';
import * as cutting from './cut-near';
import * as reading from './read-frames';
import * as knowing from './use-cuts';
import * as sound from './read-sound';
import { StepScreen } from './step-screen';

jest.mock('expo-clipboard', () => ({ getStringAsync: jest.fn(async () => '') }));
const copy = (text: string) => jest.mocked(Clipboard.getStringAsync).mockResolvedValue(text);

const withGestures = (Screen: () => React.ReactNode) =>
  function Route() {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Screen />
        <PayoutsFlow />
        <ToastHost above={0} />
      </GestureHandlerRootView>
    );
  };

const Home = () => (
  <>
    <HomeScreen />
    <RecipeLayers />
  </>
);

const routes = {
  index: Home,
  'recipe/[id]': RecipeFeed,
  'create/index': CameraRollScreen,
  'create/overview': withGestures(OverviewScreen),
  'create/step': withGestures(StepScreen),
  'create/preview': withGestures(PreviewScreen),
};

const video = { uri: 'file:///clip.mp4', duration: 120 };
const eggs: StepLine = { qty: 2, unit: '', name: 'eggs', counted: true };
const oil: StepLine = { qty: 2, unit: 'tbsp', name: 'oil', guess: true };
const soy: StepLine = { qty: 1, unit: 'tbsp', name: 'soy sauce', guess: true };

/** Steps starting here, with these words and ingredients. */
const cut = (starts: number[], words: string[] = [], lines: StepLine[][] = []) =>
  starts.map((at, i) => newStep(at, { text: words[i] ?? '', ingredients: lines[i] ?? [] }));
const frames = (n: number) => Array.from({ length: n }, (_, time) => ({ time, jpeg: 'x' }));
const stepAt = (at: number) => useDraft.getState().steps.find((s) => s.start === at)!;
const words = () => useDraft.getState().steps.map((s) => [s.start, s.text]);
type Patch = Partial<ReturnType<typeof useDraft.getState>>;
/** A recipe Salt has finished: an intro and two steps, unless told otherwise. */
const made = (patch: Patch = {}) =>
  act(() => {
    useDraft.getState().start({ duration: 120 });
    useDraft.setState({
      ...{ auto: 'done', asked: true, title: 'Lemon soup', description: 'Bright and quick.' },
      steps: cut([0, 20, 60], ['', 'Beat the eggs.', 'Simmer.'], [[], [eggs], []]),
      ...patch,
    });
  });
const open = async (patch?: Patch) => {
  await made(patch);
  return renderRoutes(routes, '/create/overview');
};
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
/** Picks from a step's ⋯. */
const pick = async (step: string, item: string) => {
  await press(`${step} options`);
  await fireEvent.press(await screen.findByText(item));
};

beforeEach(() => {
  resetMe();
  usePendingUploads.setState({ byRecipe: {}, jumpTo: null });
  useDrafts.setState({ drafts: [] });
  useDraft.getState().reset();
});

afterEach(() => {
  useOnline.setState({ offline: false });
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('A new recipe', () => {
  const lines: SplitLine[] = [
    { type: 'recipe', title: 'Omelette', description: 'A quick omelette.' },
    { type: 'step', index: 0, start: 6, sure: true, text: 'Beat the eggs.', ingredients: [eggs] },
    { type: 'step', index: 1, start: 30, sure: false, text: 'Fry.', ingredients: [oil] },
  ];
  const done: SplitLine = { type: 'done', leftover: [], cuts: [] };
  /** Answers a line at a time, as you ask for them. */
  const answering = () => {
    let [say, finish, fail] = [(_: SplitLine) => {}, () => {}, (_: Error) => {}];
    const ask = jest.spyOn(source, 'splitVideo').mockImplementation(
      (_v, onLine) =>
        new Promise((resolve, reject) => {
          [say, finish, fail] = [onLine, resolve, reject];
        }),
    );
    return {
      ask,
      say: (...some: SplitLine[]) => act(async () => some.forEach((l) => say(l))),
      finish: () => act(async () => (say(done), finish())),
      fail: () => act(async () => fail(new Error('offline'))),
    };
  };
  const pickVideo = async (uri = video.uri) => {
    await act(() => useDraft.getState().start({ ...video, uri }));
    await renderRoutes(routes, '/create/overview');
    await screen.findByText('Got the recipe written down?');
  };
  const flour: StepLine = { qty: 300, unit: 'g', name: 'flour' };
  const reads = (...some: Parameters<Parameters<typeof source.readRecipe>[1]>[0][]) =>
    jest.spyOn(source, 'readRecipe').mockImplementation(async (_t, onLine) => {
      some.forEach((l) => onLine(l));
    });
  beforeEach(() => {
    copy('');
    jest.spyOn(reading, 'readFrames').mockResolvedValue([{ time: 0, jpeg: 'x' }]);
    jest.spyOn(reading, 'picturesAt').mockResolvedValue([]);
    // Nobody speaks, unless a test says so.
    jest.spyOn(sound, 'readSound').mockResolvedValue(null);
  });

  it('works while it asks for your recipe, and shows nothing it finds until you answer', async () => {
    const salt = answering();
    await pickVideo();
    expect(await screen.findByText('Watching for steps')).toBeOnTheScreen();
    expect(salt.ask.mock.calls[0][0]).toMatchObject({
      length: 120,
      cues: [],
      seen: [],
      recipe: null,
    });
    await salt.say(...lines);
    await salt.finish();
    expect(screen.getByText('Salt has watched your video')).toBeOnTheScreen();
    expect(screen.queryByText('Step 1')).toBeNull();
    expectAccessiblePressables();

    await press('Skip');
    expect(screen.getByText('2 steps ready')).toBeOnTheScreen();
    expect(screen.getByText('Check the amounts')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Omelette')).toBeOnTheScreen();
    expect(screen.getByText('Check this cut')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Start' })).toBeOnTheScreen();
    expect(salt.ask).toHaveBeenCalledTimes(1);
    expect(words()).toEqual([
      [0, ''],
      [6, 'Beat the eggs.'],
      [30, 'Fry.'],
    ]);
  });

  it('skipped at once, says what it is doing until the steps land, keeping what you type', async () => {
    const salt = answering();
    await pickVideo();
    await press('Skip');
    expect(await screen.findByText('Watching for steps')).toBeOnTheScreen();
    await press('Publish');
    expect(screen.getByText('Almost done')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Eggs my way');
    await salt.say(...lines);
    await salt.finish();
    expect(screen.getByText('2 steps ready')).toBeOnTheScreen();
    expect(useDraft.getState()).toMatchObject({
      ...{ title: 'Eggs my way', description: 'A quick omelette.' },
    });
  });

  it('goes by the voice too, with times in the video', async () => {
    const cue = { start: 8, end: 9, text: 'First, beat two eggs.' };
    let hear = (_: (typeof cue)[]) => {};
    jest
      .spyOn(sound, 'readSound')
      .mockResolvedValue({ bytes: new Uint8Array(1), seconds: 120, shift: 0.5 });
    jest.spyOn(source, 'hearSound').mockReturnValue(new Promise((r) => (hear = r)));
    const salt = answering();
    await pickVideo();
    expect(await screen.findByText('Listening to your video')).toBeOnTheScreen();
    expect(salt.ask).not.toHaveBeenCalled();
    await act(async () => hear([cue]));
    expect(await screen.findByText('“First, beat two eggs.”')).toBeOnTheScreen();
    expect(salt.ask.mock.calls[0][0].cues).toEqual([{ ...cue, start: 8.5, end: 9.5 }]);
  });

  it('stops waiting for a late voice', async () => {
    jest.useFakeTimers();
    jest
      .spyOn(sound, 'readSound')
      .mockResolvedValue({ bytes: new Uint8Array(1), seconds: 120, shift: 0 });
    jest.spyOn(source, 'hearSound').mockReturnValue(new Promise(() => {}));
    const salt = answering();
    await pickVideo('file:///late.mp4');
    for (let i = 0; i < 12; i++) await act(async () => jest.advanceTimersByTime(1000));
    expect(salt.ask.mock.calls[0][0].cues).toEqual([]);
  });

  it('asks again when nothing comes, long before the phone notices the connection is gone', async () => {
    jest.useFakeTimers();
    const ask = jest.spyOn(source, 'splitVideo').mockReturnValue(new Promise(() => {}));
    await pickVideo();
    for (let i = 0; i < 11; i++) await act(async () => jest.advanceTimersByTime(1000));
    expect(ask).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 3; i++) await act(async () => jest.advanceTimersByTime(1000));
    expect(ask).toHaveBeenCalledTimes(2);
    expect(ask.mock.calls[0][2].aborted).toBe(true);
    expect(ask.mock.calls[1][2].aborted).toBe(false);
  });

  it('gives the pictures the time this connection needs before it gives up', async () => {
    jest.useFakeTimers();
    // 1 MB, and nothing sent yet to go by: about 25 seconds more.
    jest.spyOn(reading, 'readFrames').mockResolvedValue([{ time: 0, jpeg: 'x'.repeat(1e6) }]);
    const ask = jest.spyOn(source, 'splitVideo').mockReturnValue(new Promise(() => {}));
    await pickVideo();
    for (let i = 0; i < 35; i++) await act(async () => jest.advanceTimersByTime(1000));
    expect(ask).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 5; i++) await act(async () => jest.advanceTimersByTime(1000));
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it('waits for a connection when there’s none, and starts by itself', async () => {
    const ask = jest.spyOn(source, 'splitVideo').mockRejectedValue(new Error('offline'));
    useOnline.setState({ offline: true });
    await pickVideo();
    await act(async () => {});
    expect(ask).not.toHaveBeenCalled();
    expect(useDraft.getState().auto).toBe('working');
    expect(screen.getByText('You’re offline')).toBeOnTheScreen();
    const salt = answering();
    await act(async () => useOnline.setState({ offline: false }));
    await waitFor(() => expect(salt.ask).toHaveBeenCalledTimes(1));
    await salt.say(...lines);
    await salt.finish();
    expect(useDraft.getState().auto).toBe('done');
  });

  it('starts over when the connection goes while it’s asking', async () => {
    const ask = jest.spyOn(source, 'splitVideo').mockImplementation(async () => {
      useOnline.setState({ offline: true });
      throw new Error('The network connection was lost.');
    });
    await pickVideo();
    await waitFor(() => expect(ask).toHaveBeenCalled());
    await act(async () => {});
    expect(useDraft.getState().auto).toBe('working');
    ask.mockClear();
    const salt = answering();
    await act(async () => useOnline.setState({ offline: false }));
    await waitFor(() => expect(salt.ask).toHaveBeenCalled());
    await salt.say(...lines);
    await salt.finish();
    expect(useDraft.getState().auto).toBe('done');
  });

  it('keeps the video as one step without a connection, and tries again', async () => {
    const ask = jest.spyOn(source, 'splitVideo').mockRejectedValue(new Error('offline'));
    await pickVideo();
    await waitFor(() => expect(useDraft.getState().auto).toBe('failed'));
    // Asked twice, and once more in earnest when you skip.
    expect(ask).toHaveBeenCalledTimes(2);
    await press('Skip');
    expect(await screen.findByText(/^We couldn’t finish this one/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Step 1, what to do')).toBeOnTheScreen();

    const salt = answering();
    await press('Try again');
    await waitFor(() => expect(salt.ask).toHaveBeenCalled());
    await salt.say(...lines);
    await salt.finish();
    expect(screen.getByText('2 steps ready')).toBeOnTheScreen();
    expect(words()).toHaveLength(3);
  });

  it('carries on when you left to copy your recipe and the phone cut it off', async () => {
    const heard: ((s: 'active' | 'background') => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, on) => {
      heard.push(on as (typeof heard)[number]);
      return { remove: () => void heard.splice(heard.indexOf(on as never), 1) } as never;
    });
    const go = (state: 'active' | 'background') =>
      act(async () => {
        AppState.currentState = state;
        [...heard].forEach((on) => on(state));
      });
    const salt = answering();
    await pickVideo();
    await waitFor(() => expect(salt.ask).toHaveBeenCalled());
    await go('background');
    await salt.fail();
    await salt.fail();
    expect(useDraft.getState().auto).toBe('working');
    await go('active');
    await waitFor(() => expect(salt.ask).toHaveBeenCalledTimes(3));
    await salt.say(...lines);
    await salt.finish();
    expect(screen.getByText('Salt has watched your video')).toBeOnTheScreen();
  });

  it('guesses how many it feeds, unless you said', async () => {
    const salt = answering();
    await pickVideo();
    expect(useDraft.getState().serves).toBe(4);
    await salt.say({ type: 'serves', serves: 8 });
    expect(useDraft.getState().serves).toBe(8);
    await act(async () => useDraft.getState().set({ serves: 3 }));
    await salt.say({ type: 'serves', serves: 6 }, ...lines);
    await salt.finish();
    expect(useDraft.getState().serves).toBe(3);
  });

  it('splits the video by the steps you paste, whatever Salt had found', async () => {
    const salt = answering();
    reads(
      { type: 'recipe', title: 'Bread', description: 'Plain bread.', serves: 8 },
      { type: 'step', text: 'Mix.', ingredients: [flour] },
      { type: 'step', text: 'Bake.', ingredients: [] },
      { type: 'done' },
    );
    await pickVideo();
    await salt.say(...lines);
    await salt.finish();
    copy('Bread\n300 g flour\nMix.\nBake.\nEat.\nEnjoy.');
    await press('Paste here');
    expect(await screen.findByText('Got it. Anything to fix?')).toBeOnTheScreen();
    await press('Show all');
    expect(screen.getByText(/Enjoy\./)).toBeOnTheScreen();
    await press('Continue');
    expect(await screen.findByText('Matching your recipe to the video')).toBeOnTheScreen();
    await waitFor(() => expect(salt.ask).toHaveBeenCalledTimes(2));
    expect(useDraft.getState().title).toBe('Bread');
    expect(salt.ask.mock.lastCall![0].title).toBe('Bread');
    expect(salt.ask.mock.lastCall![0].recipe).toEqual({
      text: 'Bread\n300 g flour\nMix.\nBake.\nEat.\nEnjoy.',
      ingredients: [flour],
    });
    expect(screen.queryByDisplayValue('Beat the eggs.')).toBeNull();
    await salt.say({ type: 'serves', serves: 2 });
    await salt.say({
      ...{ type: 'step', index: 0, start: 9, sure: true, text: 'Mix.', ingredients: [flour] },
    });
    expect(screen.getByText('Writing step 2')).toBeOnTheScreen();
    await salt.say({
      ...{ type: 'step', index: 1, start: 40, sure: true, text: 'Bake.', ingredients: [] },
    });
    await salt.finish();
    expect(screen.getByText('Amounts are from your recipe')).toBeOnTheScreen();
    expect(words()).toEqual([
      [0, ''],
      [9, 'Mix.'],
      [40, 'Bake.'],
    ]);
    expect(useDraft.getState().serves).toBe(8);
    expect(screen.queryByText(/^Have it written down/)).toBeNull();
  });

  it('writes down what the video shows, for the steps and for later', async () => {
    const salt = answering();
    const seen = [{ at: 3, text: '2 eggs', shows: 'cracks eggs' }];
    const look = jest.spyOn(source, 'lookAt').mockRejectedValueOnce(new Error('busy'));
    look.mockResolvedValue(seen);
    jest.spyOn(reading, 'readFrames').mockImplementation(async (_u, _d, _f, onPart) => {
      onPart?.([{ time: 0, jpeg: 'big' }]);
      return [{ time: 0, jpeg: 'x' }];
    });
    await pickVideo();
    // Once more after a failure.
    await waitFor(() => expect(salt.ask).toHaveBeenCalled());
    expect(look).toHaveBeenCalledTimes(2);
    expect(salt.ask.mock.lastCall![0].seen).toEqual(seen);
    expect(useDraft.getState().looked).toEqual(seen);
  });

  it('gives your steps a place when the video can’t be matched', async () => {
    jest.spyOn(source, 'splitVideo').mockRejectedValue(new Error('offline'));
    reads(
      { type: 'step', text: 'Mix.', ingredients: [flour] },
      { type: 'step', text: 'Bake.', ingredients: [] },
      { type: 'done' },
    );
    await pickVideo();
    copy('Mix. Bake.');
    await press('Paste here');
    await fireEvent.press(await screen.findByRole('button', { name: 'Continue' }));
    expect(await screen.findByText(/^We couldn’t finish this one/)).toBeOnTheScreen();
    expect(words()).toEqual([
      [0, ''],
      [40, 'Mix.'],
      [80, 'Bake.'],
    ]);
  });

  it('keeps Salt’s steps when you type only ingredients, with your amounts', async () => {
    const salt = answering();
    reads(
      { type: 'leftover', ingredients: [{ qty: 3, unit: '', name: 'large eggs' }, flour] },
      { type: 'done' },
    );
    await pickVideo();
    await press('Type');
    await fireEvent.changeText(screen.getByLabelText('Your recipe'), '3 large eggs, 300 g flour');
    await press('Continue');
    expect(await screen.findByText('Matching your recipe to the video')).toBeOnTheScreen();
    await salt.say(...lines);
    await salt.finish();
    expect(await screen.findByText('Which step uses flour?')).toBeOnTheScreen();
    expect(stepAt(6)).toMatchObject({ text: 'Beat the eggs.', ingredients: [{ qty: 3 }] });
    // Oil was only Salt's guess; your list doesn't have it.
    expect(stepAt(30).ingredients).toEqual([]);
    await press('Step 2');
    expect(stepAt(30).ingredients).toEqual([flour]);
    expect(salt.ask).toHaveBeenCalledTimes(1);
  });

  it('goes back to your text when it isn’t a recipe or the connection drops', async () => {
    answering();
    reads({ type: 'not-recipe' });
    await pickVideo();
    await press('Paste here');
    expect(await screen.findByText(/^Nothing to paste/)).toBeOnTheScreen();
    copy('My day');
    await press('Paste here');
    await fireEvent.press(await screen.findByRole('button', { name: 'Continue' }));
    expect(await screen.findByText(/^That doesn’t look like a recipe/)).toBeOnTheScreen();
    expect(screen.getByText('My day')).toBeOnTheScreen();
    reads({ type: 'step', text: 'Mix.', ingredients: [] });
    await press('Continue');
    expect(await screen.findByText(/^That didn’t go through/)).toBeOnTheScreen();
    await press('Clear');
    expect(screen.getByText('Got the recipe written down?')).toBeOnTheScreen();
  });

  it('keeps what you pasted in a draft closed there, and asks again when it opens', async () => {
    answering();
    await renderRoutes(routes, '/create');
    await act(() => useDraft.getState().start({ duration: 120 }));
    await act(async () => router.push('/create/overview'));
    copy('Mix. Bake.');
    await press('Paste here');
    await screen.findByText('Mix. Bake.');
    await press('Close');
    await waitFor(() => expect(useDrafts.getState().drafts).toHaveLength(1));
    await act(() => useDraft.getState().reset());
    const [draft] = useDrafts.getState().drafts;
    await act(async () => router.push(draftScreen(draft)));
    expect(await screen.findByText('Mix. Bake.')).toBeOnTheScreen();
  });

  describe('pasting later', () => {
    const later = async () => {
      copy('My recipe');
      await press('Paste recipe');
    };

    it('takes the amounts at once when there are no steps, keeps what you typed, and can undo', async () => {
      const ask = jest.spyOn(source, 'splitVideo');
      reads(
        { type: 'leftover', ingredients: [{ qty: 3, unit: '', name: 'eggs' }, flour] },
        { type: 'done' },
      );
      await open();
      await fireEvent.changeText(screen.getByLabelText('Step 2, what to do'), 'Simmer gently.');
      await later();
      expect(await screen.findByText('Amounts match your recipe')).toBeOnTheScreen();
      expect(ask).not.toHaveBeenCalled();
      expect(stepAt(20)).toMatchObject({ text: 'Beat the eggs.', ingredients: [{ qty: 3 }] });
      expect(stepAt(60).text).toBe('Simmer gently.');
      expect(screen.getByText('Which step uses flour?')).toBeOnTheScreen();
      await press('Undo');
      expect(stepAt(20).ingredients).toEqual([eggs]);
      expect(screen.queryByText(/^Which step uses/)).toBeNull();
      expect(screen.getByText(/^Have it written down/)).toBeOnTheScreen();
    });

    it.each([
      ['Just the ingredients', 0],
      ['Use my steps too', 1],
    ])('asks before touching the steps: %s', async (choice, asks) => {
      const salt = answering();
      reads(
        { type: 'step', text: 'Whisk.', ingredients: [{ qty: 3, unit: '', name: 'eggs' }] },
        { type: 'done' },
      );
      await open();
      await later();
      expect(await screen.findByText('Use your written steps too?')).toBeOnTheScreen();
      await press(choice);
      await waitFor(() => expect(salt.ask).toHaveBeenCalledTimes(asks));
      if (!asks)
        return waitFor(() => expect(stepAt(20)).toMatchObject({ ingredients: [{ qty: 3 }] }));
      await salt.say({
        ...{ type: 'step', index: 0, start: 9, sure: true, text: 'Whisk.', ingredients: [] },
      });
      await salt.finish();
      expect(await screen.findByText('Your steps are in')).toBeOnTheScreen();
      expect(words()).toHaveLength(2);
      await press('Undo');
      expect(words()).toHaveLength(3);
    });

    it('keeps what was there and says so when the ingredients can’t be placed', async () => {
      jest.spyOn(source, 'placeIngredients').mockRejectedValue(new Error('offline'));
      reads({ type: 'leftover', ingredients: [flour] }, { type: 'done' });
      await open();
      await later();
      expect(await screen.findByText(/^We couldn’t match your ingredients/)).toBeOnTheScreen();
      expect(stepAt(20).ingredients).toEqual([eggs]);
      expect(screen.queryByText(/^Which step uses/)).toBeNull();
    });

    it('says when it isn’t a recipe, changing nothing', async () => {
      reads({ type: 'not-recipe' });
      await open();
      await later();
      expect(await screen.findByText(/^That doesn’t look like a recipe/)).toBeOnTheScreen();
      expect(words()).toHaveLength(3);
    });
  });
});

describe('Checking the recipe', () => {
  it('changes an ingredient in its step, takes an emptied one away, and adds others', async () => {
    await open();
    await press('2 eggs');
    await fireEvent.changeText(screen.getByLabelText('Change eggs'), '3 eggs');
    await press('Looks right');
    expect(stepAt(20).ingredients).toMatchObject([{ qty: 3, name: 'eggs' }]);
    await press('Add ingredient to Step 2');
    await fireEvent.changeText(screen.getByLabelText('New ingredient for Step 2'), '1 tsp salt');
    await press('Add');
    // It stays open for the next one.
    await fireEvent.changeText(screen.getByLabelText('New ingredient for Step 2'), 'pepper');
    await fireEvent(screen.getByLabelText('New ingredient for Step 2'), 'blur');
    expect(stepAt(60).ingredients.map((i) => i.name)).toEqual(['salt', 'pepper']);
    await press('3 eggs');
    await fireEvent.changeText(screen.getByLabelText('Change eggs'), '');
    await press('Looks right');
    expect(stepAt(20).ingredients).toEqual([]);
  });

  it('goes from one guess to the next until all are checked', async () => {
    await open({ steps: cut([0, 20, 60], ['', 'Mix.', 'Fry.'], [[], [oil, eggs], [soy]]) });
    expect(screen.getByRole('button', { name: 'about 2 tbsp oil' })).toBeOnTheScreen();
    await press('Start');
    // Only looking at it doesn't make it yours.
    await fireEvent(screen.getByLabelText('Change oil'), 'blur');
    await press('Start');
    await press('Looks right');
    await fireEvent.changeText(screen.getByLabelText('Change soy sauce'), '3 tbsp soy sauce');
    await press('Looks right');
    expect(screen.getByText('All amounts checked')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
    expect(stepAt(20).ingredients).toEqual([{ qty: 2, unit: 'tbsp', name: 'oil' }, eggs]);
    expect(stepAt(60).ingredients).toEqual([{ qty: 3, unit: 'tbsp', name: 'soy sauce' }]);
  });

  it('asks for a unit nobody can do without, before publishing', async () => {
    const pasta = { qty: 2, unit: '', name: 'pasta' };
    await open({ intro: false, steps: cut([0], ['Boil.'], [[pasta]]) });
    await press('Publish');
    expect(screen.getByText('Pick a unit for pasta')).toBeOnTheScreen();
    await fireEvent.press(screen.getAllByRole('button', { name: 'cups' })[0]);
    expect(screen.getByRole('button', { name: 'Publish' })).not.toBeDisabled();
  });

  it('asks which amount is right when you say another than you wrote', async () => {
    const salt = { qty: 1, unit: 'tsp', name: 'salt' };
    const step = newStep(0, {
      ...{ text: 'Season.', ingredients: [salt] },
      says: { line: 0, qty: 2, unit: 'tsp' },
    });
    await open({ intro: false, steps: [step] });
    expect(screen.getByText('salt: you say 2 tsp in the video')).toBeOnTheScreen();
    await press('Use 2 tsp');
    expect(stepAt(0).ingredients).toEqual([{ ...salt, qty: 2 }]);
    expect(screen.queryByText(/you say/)).toBeNull();
  });

  it('shows no timer, and asks nothing, when the words give no wait', async () => {
    jest
      .spyOn(source, 'readTiming')
      .mockResolvedValue([
        { label: 'Dough', verb: 'Fold', handsOn: 0, needs: [], rounds: [{ wait: 0 }, { wait: 0 }] },
      ]);
    await open({ intro: false, steps: cut([0], ['Fold twice.']) });
    await waitFor(() => expect(stepAt(0).timing).not.toBeNull(), { timeout: 4000 });
    expect(screen.queryByText(/How long/)).toBeNull();
    expect(screen.queryByRole('button', { name: /timer/ })).toBeNull();
  });

  it('reads a timer from a step’s words, and lets you change it', async () => {
    await open({
      intro: false,
      steps: cut([0], ['Stretch and fold once every 45 minutes, repeat 4 times']),
    });
    await screen.findByRole('button', { name: /^Step 1 timer/ }, { timeout: 4000 });
    expect(screen.queryByText(/How long/)).toBeNull();
    await press(/^Step 1 timer/);
    // Only what the button says: no name, no work, no last wait of its own.
    const fields = () => screen.getAllByLabelText(/^(What|How long|Every|Then|Name.*|Work.*)$/);
    expect(fields()).toHaveLength(2);
    const { handsOn, label } = stepAt(0).timing!.timing!;
    await fireEvent.changeText(screen.getByLabelText('Every'), '30 min');
    await press('Fewer times');
    await press('Save');
    const changed = stepAt(0).timing!.timing!;
    expect(changed).toMatchObject({ handsOn, label });
    expect(changed.rounds.map((r) => r.wait).slice(0, 2)).toEqual([1800, 1800]);
    expect(changed.rounds).toHaveLength(3);
    await press(/^Step 1 timer/);
    await press('Remove timer');
    expect(stepAt(0).timing).toEqual({ timing: null, mine: true });
    await press('Undo');
    expect(stepAt(0).timing?.timing).toEqual(changed);
  });

  it('merges with a neighbour, words and ingredients in order, and can undo', async () => {
    await open({
      steps: cut([0, 20, 60], ['', 'Beat the eggs.', 'Simmer.'], [[], [eggs], [soy]]),
    });
    await pick('Step 2', 'Merge with step 1');
    expect(words()).toEqual([
      [0, ''],
      [20, 'Beat the eggs. Simmer.'],
    ]);
    expect(stepAt(20).ingredients).toEqual([eggs, soy]);
    await press('Undo');
    expect(words()).toHaveLength(3);
  });

  it('merges down to one step, which has nothing left to merge with', async () => {
    await open({ intro: false, steps: cut([0, 20], ['Mix.', 'Bake.']) });
    await pick('Step 1', 'Merge with step 2');
    expect(words()).toEqual([[0, 'Mix. Bake.']]);
    await press('Step 1 options');
    expect(await screen.findByText('Split this step')).toBeOnTheScreen();
    expect(screen.queryByText(/^Merge with/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Publish' })).not.toBeDisabled();
  });

  it('says whether the first part is an intro, losing no ingredients', async () => {
    await open();
    await pick('Intro', 'This isn’t an intro');
    expect(screen.getByLabelText('Step 3, what to do')).toBeOnTheScreen();
    await act(() => useDraft.getState().listIngredients(stepAt(0).id, [oil]));
    await pick('Step 1', 'This is an intro');
    expect(screen.getByText('Which step uses oil?')).toBeOnTheScreen();
  });
});

describe('Salt writing a step again', () => {
  const real = { clip: { uri: 'file:///a.mp4', duration: 120 }, seen: frames(120) };
  /** Answers when you say so. */
  const later = <T,>() => {
    let answer = (_: T) => {};
    return {
      promise: new Promise<T>((r) => (answer = r)),
      say: (t: T) => act(async () => answer(t)),
    };
  };
  beforeEach(() => {
    jest.spyOn(sound, 'readSound').mockResolvedValue(null);
  });

  it('puts two merged steps in one instruction, and adds up what is in both', async () => {
    const words = later<string>();
    const ask = jest.spyOn(source, 'mergeWords').mockReturnValue(words.promise);
    await open({ steps: cut([0, 20, 60], ['', 'Mix.', 'Rest it.'], [[], [oil], [oil, eggs]]) });
    await pick('Step 2', 'Merge with step 1');
    expect(ask).toHaveBeenCalledWith(['Mix.', 'Rest it.']);
    expect(screen.getByDisplayValue('Mix. Rest it.')).toBeOnTheScreen();
    expect(screen.getByText(/Salt is writing…$/)).toBeOnTheScreen();
    await words.say('Mix, then rest it.');
    expect(screen.getByDisplayValue('Mix, then rest it.')).toBeOnTheScreen();
    expect(screen.queryByText(/Salt is writing…$/)).toBeNull();
    expect(stepAt(20).ingredients).toEqual([{ ...oil, qty: 4 }, eggs]);
    await press('Undo');
    expect(screen.getByDisplayValue('Rest it.')).toBeOnTheScreen();
  });

  it.each(['Undo', 'typing'])('leaves it alone after %s', async (how) => {
    const words = later<string>();
    jest.spyOn(source, 'mergeWords').mockReturnValue(words.promise);
    await open();
    await pick('Step 2', 'Merge with step 1');
    if (how === 'Undo') await press('Undo');
    else await fireEvent.changeText(screen.getByLabelText('Step 1, what to do'), 'My words.');
    await words.say('Beat and simmer.');
    expect(screen.queryByDisplayValue('Beat and simmer.')).toBeNull();
    expect(stepAt(20).text).toBe(how === 'Undo' ? 'Beat the eggs.' : 'My words.');
  });

  it('doesn’t ask about words you typed, and keeps the join when it can’t be reached', async () => {
    const ask = jest.spyOn(source, 'mergeWords').mockRejectedValue(new Error('offline'));
    await open();
    await pick('Step 2', 'Merge with step 1');
    await waitFor(() => expect(screen.queryByText(/Salt is writing…$/)).toBeNull());
    expect(stepAt(20).text).toBe('Beat the eggs. Simmer.');
    await press('Undo');
    await fireEvent.changeText(screen.getByLabelText('Step 2, what to do'), 'Simmer low.');
    await pick('Step 2', 'Merge with step 1');
    expect(ask).toHaveBeenCalledTimes(1);
    expect(stepAt(20).text).toBe('Beat the eggs. Simmer low.');
  });

  it('writes both halves of a split step and shares out its ingredients', async () => {
    const halves = later<Awaited<ReturnType<typeof source.splitWords>>>();
    const ask = jest.spyOn(source, 'splitWords').mockReturnValue(halves.promise);
    await open({
      ...real,
      steps: cut([0, 20, 60], ['', 'Beat, then fry.', 'Eat.'], [[], [eggs, oil], []]),
    });
    await pick('Step 1', 'Split this step');
    await fireEvent.press(await screen.findByRole('button', { name: 'Split here' }));
    await waitFor(() => expect(ask).toHaveBeenCalled());
    const sent = ask.mock.calls[0][0];
    expect(sent).toMatchObject({ from: 20, at: 40, to: 60, text: 'Beat, then fry.' });
    expect(sent.frames.length).toBeLessThanOrEqual(40);
    expect(sent.frames.every((f) => f.time >= 19.9 && f.time < 60)).toBe(true);
    await press('Publish');
    expect(screen.getByText('Almost done')).toBeOnTheScreen();
    await halves.say([
      { text: 'Beat the eggs.', kept: [0], added: [] },
      {
        text: 'Fry them.',
        kept: [1],
        added: [{ qty: 1, unit: 'tbsp', name: 'butter', guess: true }],
      },
    ]);
    expect(stepAt(20)).toMatchObject({ text: 'Beat the eggs.', ingredients: [eggs] });
    expect(stepAt(40)).toMatchObject({ text: 'Fry them.' });
    expect(stepAt(40).ingredients).toEqual([
      oil,
      { qty: 1, unit: 'tbsp', name: 'butter', guess: true },
    ]);
    await press('Undo');
    expect(stepAt(20)).toMatchObject({ text: 'Beat, then fry.', ingredients: [eggs, oil] });
  });
});

describe('Fixing a step', () => {
  const nudge = (label: string, times = 1) =>
    act(async () => {
      for (let i = 0; i < times; i++)
        await fireEvent(screen.getByLabelText(label), 'accessibilityAction', {
          nativeEvent: { actionName: 'increment' },
        });
    });

  it('splits from the step itself, and Cancel goes back to watching it', async () => {
    await open({ intro: false });
    const count = useDraft.getState().steps.length;
    await press('Watch Step 1');
    await press('Split');
    await press('Cancel');
    await press('Split');
    await press('Split here');
    expect(useDraft.getState().steps).toHaveLength(count + 1);
  });

  it('opens on a loop; only a step with one before it can start elsewhere', async () => {
    await open({ intro: false });
    await press('Watch Step 1');
    expect(await screen.findByRole('button', { name: 'Play or pause' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Adjust start' })).toBeNull();
    await act(() => router.back());
    await press('Watch Step 2');
    await press('Adjust start');
    await nudge('Where Step 2 starts');
    expectAccessiblePressables();
    // Nothing moves until you say so.
    await press('Cancel');
    expect(useDraft.getState().steps[1].start).toBe(20);
    await press('Adjust start');
    await nudge('Where Step 2 starts', 2);
    await press('Done');
    expect(useDraft.getState().steps[1].start).toBeGreaterThan(20);
    expect(screen.getByText(/^Step 2 now starts at/)).toBeOnTheScreen();
  });

  it('sticks to a cut it knows, and then nothing moves', async () => {
    jest.spyOn(knowing, 'useCuts').mockReturnValue([20.6]);
    const near = jest.spyOn(cutting, 'cutNear');
    await open({ clip: video });
    await press('Watch Step 1');
    await press('Adjust start');
    await nudge('Where Step 1 starts');
    await press('Done');
    expect(useDraft.getState().steps[1].start).toBe(20.6);
    expect(near).not.toHaveBeenCalled();
  });

  it('settles on a cut near where you let go, unless you move it off again', async () => {
    const near = jest.spyOn(cutting, 'cutNear').mockResolvedValue(20.62);
    await open({ clip: video });
    await press('Watch Step 1');
    await press('Adjust start');
    await nudge('Where Step 1 starts');
    expect(near).toHaveBeenCalledWith(video.uri, 20.5, 120);
    // Half a second off the cut: yours.
    await nudge('Where Step 1 starts');
    expect(near).toHaveBeenCalledTimes(1);
    await press('Done');
    expect(useDraft.getState().steps[1].start).toBeCloseTo(21.12);
  });

  it('still settles when you say Done first', async () => {
    let found = (_: number) => {};
    jest.spyOn(cutting, 'cutNear').mockReturnValue(new Promise((say) => (found = say)));
    await open({ clip: video });
    await press('Watch Step 1');
    await press('Adjust start');
    await nudge('Where Step 1 starts');
    await press('Done');
    expect(useDraft.getState().steps[1].start).toBe(20.5);
    await act(async () => found(20.62));
    expect(useDraft.getState().steps[1].start).toBe(20.62);
  });

  it('splits a step where the bar is, and can undo', async () => {
    await open();
    await pick('Step 1', 'Split this step');
    await fireEvent.press(await screen.findByRole('button', { name: 'Split here' }));
    expect(screen).toHavePathname('/create/overview');
    expect(words()).toEqual([
      [0, ''],
      [20, 'Beat the eggs.'],
      [40, ''],
      [60, 'Simmer.'],
    ]);
    await press('Undo');
    expect(words()).toHaveLength(3);
  });
});

describe('Publishing', () => {
  it('needs a title and every step described, and says which', async () => {
    await open({ title: '', steps: cut([0, 20], ['', '']) });
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
    await press('Publish');
    expect(screen.getByText('Add a title first')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Soup');
    await press('Publish');
    expect(screen.getByText('Describe Step 1 first')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Step 1, what to do'), 'Simmer.');
    expect(screen.getByRole('button', { name: 'Publish' })).not.toBeDisabled();
  });

  it('goes Home at once, where the recipe opens like any other', async () => {
    const save = jest.spyOn(source, 'publishRecipe');
    const view = await open({ leftover: [{ qty: 1, unit: 'tsp', name: 'salt' }] });
    await userEvent.setup().press(screen.getByRole('button', { name: 'Publish' }));
    expect(view.getPathname()).toBe('/');
    // The intro says what the recipe is; an ingredient without a step isn't lost.
    expect(save.mock.lastCall![0].chapters).toMatchObject([
      { start: 0, text: 'Bright and quick.', ingredients: [] },
      { start: 20, ingredients: [{ name: 'eggs' }, { name: 'salt' }] },
      { start: 60, text: 'Simmer.' },
    ]);
    await fireEvent.press(
      await screen.findByRole('link', { name: 'Open Lemon soup' }, { timeout: 4000 }),
    );
    expect((await screen.findAllByText('Bright and quick.')).length).toBeGreaterThan(0);
  });

  it.each([
    ['free', 'Use them', { qty: 1, unit: 'tbsp', name: 'soy sauce' }],
    ['paid', 'Use them', { qty: 1, unit: 'tbsp', name: 'soy sauce' }],
    ['free', 'Publish without amounts', { qty: null, unit: '', name: 'soy sauce' }],
    ['paid', 'Publish without amounts', { qty: null, unit: '', name: 'soy sauce' }],
  ] as const)('asks once about amounts Salt guessed (%s, %s)', async (access, choice, want) => {
    useMe.setState({ payoutsReady: true });
    const save = jest.spyOn(source, 'publishRecipe');
    const third: StepLine = { qty: 1, unit: 'tsp', name: 'sugar', guess: true };
    await open({ access, intro: false, steps: cut([0], ['Mix.'], [[oil, soy, third]]) });
    // Return on a row makes its amount yours, and opens the next guess.
    await press('about 2 tbsp oil');
    await fireEvent(screen.getByLabelText('Change oil'), 'submitEditing');
    // Publish is back once you're out of that one.
    await fireEvent(screen.getByLabelText('Change soy sauce'), 'blur');
    await fireEvent.press(await screen.findByRole('button', { name: 'Publish' }));
    expect(save).not.toHaveBeenCalled();
    expect(await screen.findByText('2 amounts are guesses. Check them?')).toBeOnTheScreen();
    await press(choice);
    expect(save.mock.lastCall![0].chapters[0].ingredients.slice(0, 2)).toEqual([
      { qty: 2, unit: 'tbsp', name: 'oil' },
      want,
    ]);
  });

  it('goes to the guesses to check them', async () => {
    const save = jest.spyOn(source, 'publishRecipe');
    await open({ steps: cut([0, 20], ['', 'Mix.'], [[], [oil]]) });
    await press('Publish');
    await fireEvent.press(await screen.findByRole('button', { name: 'Check it' }));
    expect(await screen.findByLabelText('Change oil')).toBeOnTheScreen();
    expect(save).not.toHaveBeenCalled();
  });

  it('needs payouts for a paid recipe, and sets them up from here', async () => {
    useMe.setState({ payoutsReady: false });
    await open({ access: 'paid' });
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Set up payouts' })).toBeOnTheScreen();
    await press('Set up payouts');
    expectAccessiblePressables();
    await press('Continue');
    await waitFor(() => expect(useMe.getState().payoutsReady).toBe(true));
    expect(screen.queryByRole('link', { name: 'Set up payouts' })).toBeNull();
    expect(screen.getByText('You keep 90%, minus card fees.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Publish' })).not.toBeDisabled();
  });

  it('can set up payouts while something else is still missing, and publishes once it’s for everyone', async () => {
    useMe.setState({ payoutsReady: false });
    await open({ access: 'paid', title: '' });
    expect(screen.getByRole('button', { name: 'Set up payouts' })).not.toBeDisabled();
    await fireEvent(screen.getByLabelText('Subscribers only'), 'valueChange', false);
    expect(screen.queryByText(/You keep 90%/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
  });

  describe('emailing subscribers', () => {
    afterEach(() => {
      ME.subscribers = 0;
      ME.emailOnPublish = true;
    });

    it('isn’t offered without any', async () => {
      await open();
      expect(screen.queryByLabelText('Email this to my subscribers')).toBeNull();
    });

    it.each([true, false])('starts at your default (%s), and does as it says', async (on) => {
      ME.subscribers = 3;
      ME.emailOnPublish = on;
      const notify = jest.spyOn(data, 'notifySubscribers');
      const view = await open();
      const toggle = await screen.findByLabelText('Email this to my subscribers');
      expect(toggle.props.value).toBe(on);
      await userEvent.setup().press(screen.getByRole('button', { name: 'Publish' }));
      expect(view.getPathname()).toBe('/');
      await waitFor(() =>
        expect(Object.keys(usePendingUploads.getState().byRecipe)).toHaveLength(0),
      );
      if (on) expect(notify).toHaveBeenCalledWith(expect.stringMatching(/^r-/));
      else expect(notify).not.toHaveBeenCalled();
    });
  });

  it('grows the video at the top into the preview, and back', async () => {
    await open();
    await press('Preview your video');
    expect(screen).toHavePathname('/create/preview');
    expect(await screen.findByRole('button', { name: 'Play or pause' })).toBeOnTheScreen();
    await press('Close preview');
    await waitFor(() => expect(screen).toHavePathname('/create/overview'));
  });

  it('says it’s not ready yet when the video is tapped too soon', async () => {
    await open({ auto: 'working', steps: [] });
    await press('Preview your video');
    expect(await screen.findByText('Almost done')).toBeOnTheScreen();
    expect(screen).toHavePathname('/create/overview');
  });

  it('previews it in the player, with nothing to like or cook, and comes back', async () => {
    const comments = jest.spyOn(source, 'getComments');
    await open();
    await press('Preview');
    expect(screen).toHavePathname('/create/preview');
    expect((await screen.findAllByText('Lemon soup')).length).toBeGreaterThan(0);
    expect(comments).not.toHaveBeenCalled();
    await act(() => router.back());
    expect(screen.getByDisplayValue('Beat the eggs.')).toBeOnTheScreen();
  });
});

describe('Closing before publishing', () => {
  const pickSample = async () => {
    await renderRoutes(routes, '/create');
    await press('Sample video, 3:24');
    expect(screen).toHavePathname('/create/overview');
  };

  it('keeps no draft of a video nothing was done to', async () => {
    jest.spyOn(source, 'splitVideo').mockRejectedValue(new Error('offline'));
    await pickSample();
    await screen.findByText('Got the recipe written down?');
    await press('Close');
    expect(screen).toHavePathname('/create');
    expect(useDrafts.getState().drafts).toEqual([]);
  });

  it('keeps what Salt found when closed at the question, and doesn’t split it again', async () => {
    const ask = jest.spyOn(source, 'splitVideo');
    await renderRoutes(routes, '/create');
    await made({ asked: false });
    await act(async () => router.push('/create/overview'));
    await screen.findByText('Salt has watched your video');
    await press('Close');
    await waitFor(() => expect(useDrafts.getState().drafts).toHaveLength(1));
    await act(() => useDraft.getState().reset());
    const [draft] = useDrafts.getState().drafts;
    expect(draft).toMatchObject({ title: 'Lemon soup', asking: true });
    await act(async () => router.push(draftScreen(draft)));
    await fireEvent.press(await screen.findByRole('button', { name: 'Skip' }));
    expect(await screen.findByDisplayValue('Simmer.')).toBeOnTheScreen();
    expect(ask).not.toHaveBeenCalled();
  });

  it('saves a draft, which opens as you left it, saves over itself and goes once published', async () => {
    await renderRoutes(routes, '/create');
    await made();
    await act(async () => router.push('/create/overview'));
    await press('Close');
    await waitFor(() => expect(useDrafts.getState().drafts).toHaveLength(1));
    await act(() => useDraft.getState().reset());
    const [draft] = useDrafts.getState().drafts;
    await act(async () => router.push(draftScreen(draft)));
    await fireEvent.changeText(await screen.findByDisplayValue('Simmer.'), 'Boil.');
    await press('Close');
    await waitFor(() => expect(useDrafts.getState().drafts[0].steps[2].text).toBe('Boil.'));
    expect(useDrafts.getState().drafts).toHaveLength(1);
    await act(async () => router.push(draftScreen(draft)));
    await screen.findByDisplayValue('Boil.');
    await press('Publish');
    expect(useDrafts.getState().drafts).toEqual([]);
  });

  it('keeps a draft you swipe back from as the ✕ does, once', async () => {
    await renderRoutes(routes, '/create');
    await made();
    await act(async () => router.push('/create/overview'));
    await press('Close');
    await waitFor(() => expect(useDrafts.getState().drafts).toHaveLength(1));
    await act(() => useDraft.getState().reset());
    const [draft] = useDrafts.getState().drafts;
    await act(async () => router.push(draftScreen(draft)));
    await fireEvent.changeText(await screen.findByDisplayValue('Simmer.'), 'Boil.');
    // What iPhone's swipe ends in.
    await act(async () => router.back());
    await waitFor(() => expect(useDrafts.getState().drafts[0].steps[2].text).toBe('Boil.'));
    expect(useDrafts.getState().drafts).toHaveLength(1);
  });

  it('opens a draft from before the overview, with its intro’s words as the description', async () => {
    const old = {
      ...{ id: 'old', owner: useMe.getState().id, savedAt: '2026-12-01T10:00:00Z' },
      ...{ duration: 120, intro: true, title: 'Soup', description: '', serves: 2 },
      ...{ access: 'free' as const, steps: cut([0, 20], ['My best soup.', 'Simmer.']) },
    };
    await act(() => useDrafts.setState({ drafts: [old as never] }));
    await renderRoutes(routes, '/create/overview?draft=old');
    expect(await screen.findByDisplayValue('My best soup.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Description').props.value).toBe('My best soup.');
    expect(screen.getByRole('button', { name: 'Publish' })).not.toBeDisabled();
  });
});

describe('New recipe accessibility', () => {
  it('labels every pressable on the camera roll', async () => {
    await renderRoutes(routes, '/create');
    await screen.findByText('Recents');
    expectAccessiblePressables();
  });

  it('labels every pressable on the overview and reports its states', async () => {
    await open({ serves: 1 });
    expect(screen.getByRole('button', { name: 'Fewer servings' })).toBeDisabled();
    expectAccessiblePressables();
  });
});

describe('Video upload', () => {
  it('shows a skeleton while the phone prepares the video, then uploads it quietly', async () => {
    jest.spyOn(source, 'splitVideo').mockReturnValue(new Promise(() => {}));
    jest.spyOn(reading, 'readFrames').mockResolvedValue([]);
    jest.spyOn(sound, 'readSound').mockResolvedValue(null);
    jest.useFakeTimers();
    useDraft.getState().prepare();
    await renderRoutes(routes, '/create/overview');
    expect(screen.getByRole('progressbar', { name: 'Preparing your video' })).toBeOnTheScreen();
    await act(async () => {
      useDraft.getState().start(video);
      useDraft.getState().startUpload();
    });
    expect(screen.getByRole('button', { name: 'Skip' })).toBeOnTheScreen();
    await act(async () => jest.advanceTimersByTime(6000));
    expect(useDraft.getState().upload?.id).toMatch(/^sample-upload-/);
    expect(screen.queryByText(/Uploading video/)).toBeNull();
  });

  it('cancels the upload when the draft is reset', async () => {
    jest.useFakeTimers();
    useDraft.getState().start(video);
    useDraft.getState().startUpload();
    useDraft.getState().reset();
    await act(async () => jest.advanceTimersByTime(6000));
    expect(useDraft.getState().upload).toBeNull();
  });
});

describe('While you type', () => {
  it('Preview and Publish step aside, also from one field to the next', async () => {
    await open();
    const focus = (label: string) => fireEvent(screen.getByLabelText(label), 'focus');
    const blur = (label: string) => fireEvent(screen.getByLabelText(label), 'blur');
    const publish = () => screen.queryByRole('button', { name: 'Publish' });
    expect(publish()).toBeOnTheScreen();
    await focus('Title');
    expect(publish()).toBeNull();
    await blur('Title');
    await focus('Step 1, what to do');
    await act(async () => jest.advanceTimersByTime(400));
    expect(publish()).toBeNull();
    await blur('Step 1, what to do');
    await waitFor(() => expect(publish()).toBeOnTheScreen());
  });

  it('come back when an ingredient is closed', async () => {
    await open();
    await press('2 eggs');
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
    await press('Looks right');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Publish' })).toBeOnTheScreen());
  });
});

describe('Editing a posted recipe', () => {
  const seed = JSON.stringify(SAMPLE_RECIPES);
  const posted = () => SAMPLE_RECIPES.find((r) => r.id === 'r-gnocchi')!;
  beforeEach(() => {
    posted().creator = ME;
  });
  const edit = async () => {
    await renderRoutes(routes, '/recipe/r-gnocchi');
    await fireEvent.press(await screen.findByRole('button', { name: 'Recipe options' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Edit' }));
    await screen.findByRole('button', { name: 'Save' });
  };
  /** The buttons of the question the ✕ asks. */
  const asks = () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    return async (answer: string) => {
      await press('Close');
      const buttons = alert.mock.calls.at(-1)?.[2];
      await act(() => buttons?.find((b) => b.text === answer)?.onPress?.());
    };
  };
  afterEach(() => {
    SAMPLE_RECIPES.splice(0, SAMPLE_RECIPES.length, ...JSON.parse(seed));
  });

  it('opens filled in, with nothing that only a new recipe needs', async () => {
    const split = jest.spyOn(source, 'splitVideo');
    const upload = jest.spyOn(source, 'uploadVideo');
    await edit();
    expect(screen.getByLabelText('Title')).toHaveDisplayValue('Pork belly egg biscuit');
    expect(screen.getByLabelText('Step 1, what to do')).toHaveDisplayValue(
      posted().chapters[1].text,
    );
    for (const name of ['Publish', 'Paste recipe', 'Skip'])
      expect(screen.queryByRole('button', { name })).toBeNull();
    expect(screen.queryByLabelText('Email this to my subscribers')).toBeNull();
    expect(split).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
    expectAccessiblePressables();
  });

  it('saves everything about it, and nothing else changes', async () => {
    const before = JSON.parse(JSON.stringify(posted())) as Recipe;
    await edit();
    await fireEvent.changeText(screen.getByLabelText('Title'), ' Breakfast biscuit ');
    await fireEvent.changeText(screen.getByLabelText('Step 1, what to do'), 'Score the skin.');
    await press('More servings');
    await press('Save');
    await waitFor(() => expect(posted().title).toBe('Breakfast biscuit'));
    const { title, chapters, serves, ...rest } = posted();
    const { title: _t, chapters: were, serves: served, ...had } = before;
    expect(title).toBe('Breakfast biscuit');
    expect(serves).toBe(served + 1);
    expect(rest).toEqual(had);
    expect(chapters[1]).toEqual({ ...were[1], text: 'Score the skin.', timing: null });
    expect(chapters.map((c) => [c.start, c.ingredients])).toEqual(
      were.map((c) => [c.start, c.ingredients]),
    );
    await waitFor(() => expect(screen).toHavePathname('/recipe/r-gnocchi'));
  });

  it('merges steps', async () => {
    const count = posted().chapters.length;
    await edit();
    await pick('Step 2', 'Merge with step 1');
    await waitFor(() => expect(useDraft.getState().reworking).toEqual([]));
    await press('Save');
    await waitFor(() => expect(posted().chapters).toHaveLength(count - 1));
  });

  it('closes at once when nothing changed', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    await edit();
    await press('Close');
    await waitFor(() => expect(screen).toHavePathname('/recipe/r-gnocchi'));
    expect(alert).not.toHaveBeenCalled();
    expect(useDrafts.getState().drafts).toEqual([]);
  });

  it('asks before throwing changes away', async () => {
    const answer = asks();
    await edit();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Other');
    await answer('Keep editing');
    expect(screen.getByLabelText('Title')).toHaveDisplayValue('Other');
    await answer('Discard');
    await waitFor(() => expect(screen).toHavePathname('/recipe/r-gnocchi'));
    expect(posted().title).toBe('Pork belly egg biscuit');
  });

  it('saves from the ✕, unless something is missing', async () => {
    const answer = asks();
    await edit();
    await fireEvent.changeText(screen.getByLabelText('Title'), ' ');
    await answer('Save');
    expect(screen.getByText('Add a title first')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Other');
    await answer('Save');
    await waitFor(() => expect(posted().title).toBe('Other'));
  });

  it('keeps your changes when saving fails', async () => {
    jest.spyOn(source, 'saveRecipe').mockRejectedValue(new Error('offline'));
    await edit();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Other');
    await press('Save');
    expect(
      await screen.findByText('Couldn’t save. Check your connection and try again.'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Title')).toHaveDisplayValue('Other');
  });

  it('asks about amounts that are still guesses', async () => {
    posted().chapters[1].ingredients = [oil];
    await edit();
    expect(screen.getByText('1 ingredient to check')).toBeOnTheScreen();
    await press('Save');
    await fireEvent.press(await screen.findByRole('button', { name: 'Save without amounts' }));
    await waitFor(() =>
      expect(posted().chapters[1].ingredients).toEqual([{ qty: null, unit: '', name: 'oil' }]),
    );
  });

  it('saves one that was for subscribers already while payouts don’t work', async () => {
    const { access } = posted();
    posted().access = 'paid';
    await edit();
    await act(() => useMe.setState({ payoutsReady: false }));
    expect(screen.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
    posted().access = access;
  });

  it('asks for payouts when one becomes for subscribers', async () => {
    const { access } = posted();
    posted().access = 'free';
    await edit();
    await act(() => useMe.setState({ payoutsReady: false }));
    await fireEvent(screen.getByLabelText('Subscribers only'), 'valueChange', true);
    expect(screen.getByRole('button', { name: 'Set up payouts' })).toBeOnTheScreen();
    posted().access = access;
  });

  it('never opens someone else’s', async () => {
    await renderRoutes(routes, '/');
    await act(() => router.push('/create/overview?edit=r-salmon'));
    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(useDraft.getState().clip).toBeNull();
  });
});
