/// <reference types="jest" />

import 'react-native-gesture-handler/jestSetup';
import { act, fireEvent, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useMe, usePendingUploads } from '@/data';
import * as data from '@/data/recipes';
import { ME } from '@/data/sample';
import { source } from '@/data/source';
import { draftScreen, useDrafts } from '@/lib/drafts';
import { newStep, type StepLine } from '@/lib/steps';
import { ToastHost } from '@/ui';

import { HomeScreen } from '../home';
import { PreviewScreen, RecipeFeed } from '../recipe';
import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import type { SplitLine } from '../../../supabase/functions/_shared/split-stream';
import { CameraRollScreen } from './camera-roll-screen';
import { useDraft } from './draft-store';
import { OverviewScreen } from './overview-screen';
import * as reading from './read-frames';
import * as sound from './read-sound';
import { StepScreen } from './step-screen';

const withGestures = (Screen: () => React.ReactNode) =>
  function Route() {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Screen />
        <ToastHost above={0} />
      </GestureHandlerRootView>
    );
  };

const routes = {
  index: HomeScreen,
  'recipe/[id]': RecipeFeed,
  'create/index': CameraRollScreen,
  'create/overview': withGestures(OverviewScreen),
  'create/step': withGestures(StepScreen),
  'create/preview': PreviewScreen,
};

const video = { uri: 'file:///clip.mp4', duration: 120, hue: 0 };
const eggs: StepLine = { qty: 2, unit: '', name: 'eggs', counted: true };
const oil: StepLine = { qty: 2, unit: 'tbsp', name: 'oil', guess: true };
const soy: StepLine = { qty: 1, unit: 'tbsp', name: 'soy sauce', guess: true };

/** Steps starting here, with these words and ingredients. */
const cut = (starts: number[], words: string[] = [], lines: StepLine[][] = []) =>
  starts.map((at, i) => newStep(at, { text: words[i] ?? '', ingredients: lines[i] ?? [] }));
const stepAt = (at: number) => useDraft.getState().steps.find((s) => s.start === at)!;
const words = () => useDraft.getState().steps.map((s) => [s.start, s.text]);
type Patch = Partial<ReturnType<typeof useDraft.getState>>;
/** A recipe Salt has finished: an intro and two steps, unless told otherwise. */
const made = (patch: Patch = {}) =>
  act(() => {
    useDraft.getState().start({ duration: 120, hue: 0 });
    useDraft.setState({
      ...{ auto: 'done', title: 'Lemon soup', description: 'Bright and quick.' },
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
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Salt filling in a new recipe', () => {
  const lines: SplitLine[] = [
    { type: 'recipe', title: 'Omelette', description: 'A quick omelette.' },
    { type: 'step', index: 0, start: 6, sure: true, text: 'Beat the eggs.', ingredients: [eggs] },
    { type: 'step', index: 1, start: 30, sure: false, text: 'Fry.', ingredients: [oil] },
  ];
  const done: SplitLine = { type: 'done', leftover: [] };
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
  };
  beforeEach(() => {
    jest.spyOn(reading, 'readFrames').mockResolvedValue([{ time: 0, jpeg: 'x' }]);
    jest.spyOn(reading, 'picturesAt').mockResolvedValue([]);
    // Nobody speaks, unless a test says so.
    jest.spyOn(sound, 'readSound').mockResolvedValue(null);
  });

  it('shows each step the moment it is written, and can be published only at the end', async () => {
    const salt = answering();
    await pickVideo();
    expect(await screen.findByText('Watching for steps')).toBeOnTheScreen();
    expect(salt.ask.mock.calls[0][0]).toMatchObject({ length: 120, cues: [], written: [] });

    await salt.say(lines[0], lines[1]);
    expect(screen.getByDisplayValue('Omelette')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Beat the eggs.')).toBeOnTheScreen();
    expect(screen.getByText('Writing step 2')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
    await press('Publish');
    expect(screen.getByText('Almost done')).toBeOnTheScreen();

    await salt.say(lines[2]);
    await salt.finish();
    expect(screen.getByText('2 steps ready. Check the amounts.')).toBeOnTheScreen();
    expect(screen.getByText('Check this cut')).toBeOnTheScreen();
    expect(words()).toEqual([
      [0, ''],
      [6, 'Beat the eggs.'],
      [30, 'Fry.'],
    ]);
  });

  it('never changes what you have written meanwhile', async () => {
    const salt = answering();
    await pickVideo();
    await screen.findByText('Watching for steps');
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Eggs my way');
    await salt.say(lines[0], lines[1]);
    await fireEvent.changeText(screen.getByLabelText('Step 1, what to do'), 'Whisk.');
    await salt.say({ type: 'differs', step: 0, ingredient: 0, qty: 3, unit: '' }, lines[2]);
    await salt.finish();
    expect(useDraft.getState()).toMatchObject({
      title: 'Eggs my way',
      description: 'A quick omelette.',
    });
    expect(stepAt(6).text).toBe('Whisk.');
    expect(stepAt(6).says).toBeUndefined();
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

  it('keeps the video as one step without a connection, after trying twice, and tries again', async () => {
    const ask = jest.spyOn(source, 'splitVideo').mockRejectedValue(new Error('offline'));
    await pickVideo();
    expect(await screen.findByText(/^We couldn’t finish this one/)).toBeOnTheScreen();
    expect(ask).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText('Step 1, what to do')).toBeOnTheScreen();

    const salt = answering();
    await press('Try again');
    await salt.say(...lines);
    await salt.finish();
    expect(screen.getByText('2 steps ready. Check the amounts.')).toBeOnTheScreen();
    expect(words()).toHaveLength(3);
  });

  it('keeps the steps that came when it stops halfway', async () => {
    const salt = answering();
    await pickVideo();
    await screen.findByText('Watching for steps');
    await salt.say(lines[0], lines[1]);
    await salt.fail();
    expect(await screen.findByText(/^We couldn’t finish this one/)).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Beat the eggs.')).toBeOnTheScreen();
  });

  it('carries on with a draft closed midway when it opens again', async () => {
    const salt = answering();
    await renderRoutes(routes, '/create');
    await act(() => useDraft.getState().start({ duration: 120, hue: 0 }));
    await act(async () => router.push('/create/overview'));
    await screen.findByText('Watching for steps');
    await salt.say(lines[0], lines[1]);
    await press('Close');
    await waitFor(() => expect(useDrafts.getState().drafts).toHaveLength(1));
    await act(() => useDraft.getState().reset());
    const [draft] = useDrafts.getState().drafts;
    await act(async () => router.push(draftScreen(draft)));
    await waitFor(() => expect(salt.ask).toHaveBeenCalledTimes(2));
    await salt.say(...lines);
    await salt.finish();
    expect(await screen.findByText('2 steps ready. Check the amounts.')).toBeOnTheScreen();
    expect(words().map(([, text]) => text)).toEqual(['', 'Beat the eggs.', 'Fry.']);
  });

  describe('pasting your own recipe', () => {
    const flour: StepLine = { qty: 300, unit: 'g', name: 'flour' };
    const paste = async () => {
      await press('Paste my recipe');
      await fireEvent.changeText(await screen.findByLabelText('Your recipe'), 'My recipe');
      await press('Use this recipe');
    };
    const reads = (...said: Parameters<Parameters<typeof source.readRecipe>[1]>[0][]) =>
      jest.spyOn(source, 'readRecipe').mockImplementation(async (_t, onLine) => {
        said.forEach((l) => onLine(l));
      });

    it('splits the video again by its steps when you changed none', async () => {
      const salt = answering();
      reads(
        { type: 'recipe', title: 'Bread', description: 'Plain bread.', serves: 8 },
        { type: 'step', text: 'Mix.', ingredients: [flour] },
        { type: 'done' },
      );
      await open();
      await paste();
      await waitFor(() => expect(salt.ask).toHaveBeenCalled());
      expect(salt.ask.mock.calls[0][0].written).toEqual([{ text: 'Mix.', ingredients: [flour] }]);
      await salt.say({
        ...{ type: 'step', index: 0, start: 9, sure: true },
        ...{ text: 'Mix.', ingredients: [flour] },
      });
      await salt.finish();
      expect(words()).toEqual([
        [0, ''],
        [9, 'Mix.'],
      ]);
      expect(useDraft.getState().serves).toBe(8);
    });

    it('takes only the ingredients once you have changed a step, and asks about the rest', async () => {
      const ask = jest.spyOn(source, 'splitVideo');
      reads(
        { type: 'step', text: 'Whisk.', ingredients: [{ qty: 3, unit: '', name: 'eggs' }] },
        { type: 'leftover', ingredients: [flour] },
        { type: 'done' },
      );
      await open();
      await fireEvent.changeText(screen.getByLabelText('Step 2, what to do'), 'Simmer gently.');
      await paste();
      expect(await screen.findByText('Which step uses flour?')).toBeOnTheScreen();
      expect(ask).not.toHaveBeenCalled();
      expect(stepAt(20)).toMatchObject({ text: 'Beat the eggs.', ingredients: [{ qty: 3 }] });
      expect(stepAt(60).text).toBe('Simmer gently.');
      await press('Step 2');
      expect(stepAt(60).ingredients).toEqual([flour]);
      expect(screen.queryByText(/^Which step uses/)).toBeNull();
    });

    it('says so when it isn’t a recipe, and when the connection drops, changing nothing', async () => {
      reads({ type: 'not-recipe' });
      await open();
      await paste();
      expect(await screen.findByText(/^That doesn’t look like a recipe/)).toBeOnTheScreen();
      reads({ type: 'step', text: 'Mix.', ingredients: [] });
      await press('Use this recipe');
      expect(await screen.findByText(/^That didn’t go through/)).toBeOnTheScreen();
      expect(screen.getByDisplayValue('My recipe')).toBeOnTheScreen();
      expect(words()).toHaveLength(3);
    });
  });
});

describe('Checking the recipe', () => {
  it('lists every ingredient with its step; a change in either place shows in both', async () => {
    await open();
    await press('Eggs, 2. Step 1');
    await fireEvent.changeText(screen.getByLabelText('Change eggs'), '3 eggs');
    await fireEvent(screen.getByLabelText('Change eggs'), 'blur');
    expect(screen.getByRole('button', { name: 'Eggs, 3' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Eggs, 3. Step 1' })).toBeOnTheScreen();
  });

  it('asks which step uses an ingredient added at the top', async () => {
    await open();
    const [top] = screen.getAllByLabelText('Add an ingredient');
    await fireEvent.changeText(top, '1 tsp salt');
    await fireEvent(top, 'blur');
    expect(screen.getByText('Which step uses salt?')).toBeOnTheScreen();
    await press('Step 2');
    expect(stepAt(60).ingredients).toEqual([{ qty: 1, unit: 'tsp', name: 'salt' }]);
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

  it('reads a timer from a step’s words, asks what they leave out, and lets you change it', async () => {
    await open({
      intro: false,
      steps: cut([0], ['Stretch and fold once every 45 minutes, repeat 4 times']),
    });
    expect(
      await screen.findByText('How long after the last fold?', {}, { timeout: 4000 }),
    ).toBeOnTheScreen();
    await press('1 h');
    expect(stepAt(0).timing).toMatchObject({ mine: true });
    await press(/^Step 1 timer/);
    await press('No timer for this step');
    await press('Tap again to remove the timer');
    expect(stepAt(0).timing).toEqual({ timing: null, mine: true });
  });

  it('merges with a neighbour, words and ingredients in order, and can undo', async () => {
    await open({
      steps: cut([0, 20, 60], ['', 'Beat the eggs.', 'Simmer.'], [[], [eggs], [soy]]),
    });
    await pick('Step 2', 'Merge with step above');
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
    await pick('Step 1', 'Merge with step below');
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

describe('Fixing a step', () => {
  it('opens on a loop; only a step with one before it can start elsewhere', async () => {
    await open({ intro: false });
    await press('Watch Step 1');
    expect(await screen.findByText('Step 1')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Adjust when step starts' })).toBeNull();
    await press('Done');
    await press('Watch Step 2');
    await press('Adjust when step starts');
    const bar = screen.getByLabelText('Start of Step 2');
    await fireEvent(bar, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(useDraft.getState().steps[1].start).toBe(20.5);
    expectAccessiblePressables();
  });

  it('splits a step at the moment on screen, not at its very start', async () => {
    await open();
    await pick('Step 1', 'Split this step');
    await fireEvent.press(await screen.findByRole('button', { name: 'Split here' }));
    expect(screen.getByText('Too close to the start or end')).toBeOnTheScreen();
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
    // Returning on a row makes its amount yours.
    await press('Oil, about 2 tbsp. Step 1');
    await fireEvent(screen.getByLabelText('Change oil'), 'blur');
    await press('Publish');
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
    await waitFor(() => expect(screen.queryByText(/is a guess/)).toBeNull());
    expect(save).not.toHaveBeenCalled();
  });

  it('needs payouts for a paid recipe, and sets them up from here', async () => {
    useMe.setState({ payoutsReady: false });
    await open({ access: 'paid' });
    await press('Publish');
    expect(screen.getByText('Set up payouts first')).toBeOnTheScreen();
    expectAccessiblePressables();
    await press('Continue to Stripe');
    await waitFor(() => expect(useMe.getState().payoutsReady).toBe(true));
    expect(screen.queryByText('Set up payouts first')).toBeNull();
    expect(screen.getByRole('button', { name: 'Publish' })).not.toBeDisabled();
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
    await screen.findByText(/^We couldn’t finish this one/);
    await press('Close');
    expect(screen).toHavePathname('/create');
    expect(useDrafts.getState().drafts).toEqual([]);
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

  it('opens a draft from before the overview, with its intro’s words as the description', async () => {
    const old = {
      ...{ id: 'old', owner: useMe.getState().id, savedAt: '2026-12-01T10:00:00Z' },
      ...{ duration: 120, hue: 0, intro: true, title: 'Soup', description: '', serves: 2 },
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
    expect(screen.getByRole('radio', { name: /^Free/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /^Paid/ })).not.toBeChecked();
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
    expect(screen.getByRole('button', { name: 'Publish' })).toBeOnTheScreen();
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
