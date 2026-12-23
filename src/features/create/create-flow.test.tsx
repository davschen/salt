/// <reference types="jest" />

import 'react-native-gesture-handler/jestSetup';
import { act, fireEvent, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Keyboard } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useMe, usePendingUploads } from '@/data';
import * as data from '@/data/recipes';
import { ME } from '@/data/sample';

import { HomeScreen } from '../home';
import { RecipeFeed } from '../recipe';
import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { CameraRollScreen } from './camera-roll-screen';
import { ChaptersScreen } from './chapters-screen';
import * as reading from './read-frames';
import * as sound from './read-sound';
import { RecipeScreen } from './recipe-screen';
import { DetailsScreen } from './details-screen';
import { source } from '@/data/source';
import { draftScreen, useDrafts } from '@/lib/drafts';
import type { RecipeLine } from '../../../supabase/functions/_shared/read-recipe';
import { newStep, type StepLine } from '@/lib/steps';
import { useDraft } from './draft-store';

function ChaptersRoute() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ChaptersScreen />
    </GestureHandlerRootView>
  );
}

const routes = {
  index: HomeScreen,
  'recipe/[id]': RecipeFeed,
  'create/index': CameraRollScreen,
  'create/recipe': RecipeScreen,
  'create/chapters': ChaptersRoute,
  'create/details': DetailsScreen,
};

const start = (clip = { duration: 120, hue: 0 }) => useDraft.getState().start(clip);

/** Steps starting here, with these words and ingredients. */
const cut = (starts: number[], words: string[] = [], lines: StepLine[][] = []) =>
  starts.map((at, i) => newStep(at, { text: words[i] ?? '', ingredients: lines[i] ?? [] }));
const stepAt = (at: number) => useDraft.getState().steps.find((s) => s.start === at)!;

beforeEach(() => {
  resetMe();
  usePendingUploads.setState({ byRecipe: {}, jumpTo: null });
  useDraft.getState().reset();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('New recipe flow', () => {
  it('opens chapters after choosing a sample clip', async () => {
    await renderRoutes(routes, '/create');
    expect(screen.getByText('New recipe')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Sample video, 3:24' }));
    expect(screen).toHavePathname('/create/recipe');
    await fireEvent.press(await screen.findByRole('button', { name: 'Skip' }));
    expect(screen).toHavePathname('/create/chapters');
    expect(await screen.findByLabelText('Describe Intro')).toBeOnTheScreen();
  });

  it('keeps Next disabled until every chapter is described, then says which and opens it', async () => {
    await act(() => start());
    await renderRoutes(routes, '/create/chapters');

    const next = await screen.findByRole('button', { name: 'Next' });
    expect(next).toBeDisabled();
    await fireEvent.press(next);
    expect(screen.getByText('Describe the intro first')).toBeOnTheScreen();

    const description = screen.getByPlaceholderText('The whole recipe in one sentence (required)');
    expect(description).toBeOnTheScreen();
    await fireEvent.changeText(description, 'Whisk everything together.');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));

    const ready = screen.getByRole('button', { name: 'Next' });
    expect(ready).not.toBeDisabled();
    await fireEvent.press(ready);
    expect(screen).toHavePathname('/create/details');
  });

  it('adds a chapter when Split is pressed while the video plays', async () => {
    jest.useFakeTimers();
    await act(() => start());
    await renderRoutes(routes, '/create/chapters');
    await screen.findByLabelText('Describe Intro');

    await fireEvent.press(screen.getByLabelText('Play or pause'));
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Split' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));

    expect(await screen.findByRole('button', { name: 'Step 1' })).toBeOnTheScreen();
  });

  it('reports the intro checkbox checked and renames chapters with and without an intro', async () => {
    await act(() => start());
    await act(() => useDraft.setState({ steps: cut([0, 50]) }));
    await renderRoutes(routes, '/create/chapters');

    const intro = await screen.findByRole('checkbox', { name: 'Video has an introduction' });
    expect(intro).toBeChecked();
    expect(screen.getByLabelText('Describe Intro')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Step 1' })).toBeOnTheScreen();

    await fireEvent.press(intro);
    expect(screen.getByRole('checkbox', { name: 'Video has an introduction' })).not.toBeChecked();
    expect(screen.queryByLabelText('Describe Intro')).toBeNull();
    expect(screen.getByLabelText('Describe Step 1')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Step 1' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Step 2' })).toBeOnTheScreen();
  });

  it('offers an ingredients field for each step but not for the intro', async () => {
    await act(() => start());
    await act(() => useDraft.setState({ steps: cut([0, 50]) }));
    await renderRoutes(routes, '/create/chapters');

    await fireEvent(await screen.findByLabelText('Describe Intro'), 'focus');
    expect(screen.queryByLabelText('Add an ingredient')).toBeNull();
    await act(() => useDraft.getState().describe(stepAt(0).id, 'Biscuits for breakfast'));
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Step 1' }));
    await fireEvent(screen.getByLabelText('Describe Step 1'), 'focus');
    const field = screen.getByLabelText('Add an ingredient');
    const saved = () => stepAt(50).ingredients;

    // Return sorts the line into a row; pasted lines become a row each.
    await fireEvent.changeText(field, '1 1/2 cups flour');
    expect(screen.getByText('1½ cups')).toBeOnTheScreen();
    await fireEvent(field, 'submitEditing');
    await fireEvent.changeText(field, '2 eggs\nSalt to taste');
    expect(saved()).toEqual([
      { qty: 1.5, unit: 'cup', name: 'flour' },
      { qty: 2, unit: '', name: 'eggs' },
      { qty: null, unit: '', name: 'Salt' },
    ]);
    expect(screen.getByText('As needed')).toBeOnTheScreen();

    // A number that can't stand alone asks for its unit before Done, even if not returned yet.
    await fireEvent.changeText(field, '2 pasta');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByText('Pick a unit for pasta')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Done' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'cups' }));
    expect(saved()[3]).toEqual({ qty: 2, unit: 'cup', name: 'pasta' });

    // Tapping a row puts it in the field, and it stays on the list until it's changed.
    const edit = (row: string) =>
      fireEvent.press(screen.getByRole('button', { name: `Edit ${row}` }));
    const change = (text: string) =>
      fireEvent.changeText(screen.getByLabelText('Change the ingredient'), text);
    await edit('eggs, 2');
    expect(screen.getByDisplayValue('2 eggs')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Edit eggs, 2' })).toBeSelected();
    expect(saved()).toHaveLength(4);
    await change('3 duck eggs');
    // Tapping another row finishes this one first.
    await edit('pasta, 2 cups');
    expect(saved()[1]).toEqual({ qty: 3, unit: '', name: 'duck eggs' });
    expect(screen.getByDisplayValue('2 cups pasta')).toBeOnTheScreen();
    expectAccessiblePressables();
    // Emptied, it goes.
    await change('');
    await fireEvent(await screen.findByLabelText('Change the ingredient'), 'submitEditing');
    expect(saved()).toHaveLength(3);
    await fireEvent.changeText(screen.getByLabelText('Add an ingredient'), 'basil');

    // Done keeps the line still being typed.
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(saved()).toHaveLength(4);
    expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
    expect(screen.getByLabelText('Add an ingredient')).toBeOnTheScreen();
  });

  it('goes back to the main view when the keyboard is dragged away, keeping a typed line', async () => {
    const hide: (() => void)[] = [];
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, fn: () => void) => {
      if (name === 'keyboardWillHide') hide.push(fn);
      return { remove: () => {} };
    }) as never);
    await act(() => start());
    await act(() => useDraft.setState({ intro: false }));
    await renderRoutes(routes, '/create/chapters');
    const field = await screen.findByLabelText('Add an ingredient');
    const dragAway = () => act(async () => hide.forEach((fn) => fn()));

    await fireEvent(field, 'focus');
    await fireEvent.changeText(field, '2 pasta');
    await dragAway();
    // It still needs a unit: the question stays up.
    expect(screen.getByText('Pick a unit for pasta')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Done' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'cups' }));
    await fireEvent.changeText(screen.getByLabelText('Add an ingredient'), 'salt');
    await dragAway();
    expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
    expect(stepAt(0).ingredients).toHaveLength(2);
    jest.restoreAllMocks();
  });

  it('shows the video full screen and back, with your words kept', async () => {
    await act(() => start());
    await renderRoutes(routes, '/create/chapters');
    await fireEvent.changeText(await screen.findByLabelText('Describe Intro'), 'Biscuits');
    await fireEvent.press(screen.getByRole('button', { name: 'Full screen' }));
    expect(screen.queryByLabelText('Describe Intro')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
    expectAccessiblePressables();
    await fireEvent.press(screen.getByRole('button', { name: 'Close full screen' }));
    expect(await screen.findByDisplayValue('Biscuits')).toBeOnTheScreen();
  });

  it('starts with the first chapter without words, and Next walks through them', async () => {
    await act(() => start());
    await act(() => useDraft.setState({ steps: cut([0, 20, 40]) }));
    await renderRoutes(routes, '/create/chapters');

    // Tapping the panel opens the intro first: nothing before the playhead has words yet.
    await fireEvent(await screen.findByLabelText('Describe Intro'), 'focus');
    await act(() => useDraft.getState().describe(stepAt(0).id, 'Biscuits'));
    // Splitting is for the main view. Step 1 (up to the last split) still needs words: Next, not Done.
    expect(screen.queryByRole('button', { name: 'Split' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    await act(() => useDraft.getState().describe(stepAt(20).id, 'Mix'));
    // Step 2 runs to the end of the video: nothing left up to the last split, so Done.
    expect(screen.getByRole('button', { name: 'Done' })).toBeOnTheScreen();
  });

  describe('timers read from the steps', () => {
    const FOLDS = 'Stretch and fold once every 45 minutes, repeat 4 times';
    const button = (name: string | RegExp) => screen.getByRole('button', { name });
    const openDetails = async () => {
      await act(() => start());
      await act(() =>
        useDraft.setState({
          steps: cut([0, 20, 60], ['Focaccia', 'Mix it all', FOLDS]),
          title: 'Focaccia',
        }),
      );
      await renderRoutes(routes, '/create/details');
      await screen.findByText('Timers');
    };
    const folds = () => stepAt(60).timing!.timing;

    it('finds four folds, asks about the last rest, and takes the answer', async () => {
      await openDetails();
      expect(screen.getByText('Fold, rest 45 min, 4 times')).toBeOnTheScreen();
      expect(folds()?.rounds.map((r) => r.wait)).toEqual([2700, 2700, 2700, 0]);
      expect(screen.getByText('How long after the last fold?')).toBeOnTheScreen();
      expectAccessiblePressables();
      await fireEvent.press(button('1 h'));
      expect(screen.getByText('Fold, rest 45 min, 4 times, then 1 h')).toBeOnTheScreen();
      expect(screen.queryByText('How long after the last fold?')).toBeNull();
    });

    it('changes a timer from its row, and can take it away', async () => {
      await openDetails();
      const row = /^Step 2, Fold/;
      await fireEvent.press(button(row));
      await fireEvent.press(button('Fewer times'));
      await fireEvent.changeText(screen.getByLabelText('Wait after the last'), 'a while');
      await fireEvent.press(button('Save'));
      expect(screen.getByText(/Write times like/)).toBeOnTheScreen();
      await fireEvent.changeText(screen.getByLabelText('Wait after the last'), '1h 30');
      await fireEvent.press(button('Save'));
      expect(folds()?.rounds.map((r) => r.wait)).toEqual([2700, 2700, 5400]);

      await fireEvent.press(button(row));
      await fireEvent.press(button('No timer for this step'));
      await fireEvent.press(button('Tap again to remove the timer'));
      expect(folds()).toBeNull();
      expect(screen.queryByText('Timers')).toBeNull();
    });

    it('publishes with the timing, or without it when it can’t be read', async () => {
      const save = jest.spyOn(source, 'publishRecipe');
      await openDetails();
      await fireEvent.press(button('No wait'));
      await fireEvent.press(button('Publish'));
      const sent = save.mock.calls[0][0].chapters;
      expect(sent.map((c) => c.timing?.rounds.length ?? null)).toEqual([null, null, 4]);
      save.mockRestore();
    });

    it('never holds up publishing', async () => {
      jest.spyOn(source, 'readTiming').mockReturnValue(new Promise(() => {}));
      const save = jest.spyOn(source, 'publishRecipe');
      await act(() => start());
      await act(() => useDraft.setState({ title: 'Quick' }));
      await renderRoutes(routes, '/create/details');
      await fireEvent.press(await screen.findByRole('button', { name: 'Publish' }));
      expect(save.mock.calls[0][0].chapters[0].timing).toBeNull();
      jest.restoreAllMocks();
    });
  });

  describe('pasting or writing the recipe', () => {
    const paste = async (text: string) => {
      await act(() => start());
      await renderRoutes(routes, '/create/recipe');
      await fireEvent.changeText(await screen.findByLabelText('Your recipe'), text);
      await fireEvent.press(screen.getByRole('button', { name: 'Make steps' }));
    };
    const says = (...lines: RecipeLine[]) =>
      jest.spyOn(source, 'readRecipe').mockImplementation(async (_text, onLine) => {
        lines.forEach(onLine);
      });
    const flour = { qty: 350, unit: 'g', name: 'bread flour' };
    const eggs = { qty: 2, unit: '', name: 'eggs' };
    beforeEach(() => useDrafts.setState({ drafts: [] }));
    afterEach(() => jest.restoreAllMocks());

    it('makes steps, and if the video can’t be split, Split gives each its place in turn', async () => {
      says(
        { type: 'recipe', title: 'Pasta', description: 'Fresh egg pasta.', serves: 2 },
        { type: 'step', text: 'Mix the dough.', ingredients: [flour, eggs] },
        { type: 'step', text: 'Roll it out.', ingredients: [] },
        { type: 'leftover', ingredients: [{ qty: null, unit: '', name: 'basil' }] },
        { type: 'done' },
      );
      jest.spyOn(source, 'splitVideo').mockRejectedValue(new Error('offline'));
      await paste('my notes');
      expect(await screen.findByText('Roll it out.')).toBeOnTheScreen();
      expect(screen.getByText('350 g bread flour, 2 eggs')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
      expect(screen).toHavePathname('/create/chapters');
      expect(await screen.findByDisplayValue('Fresh egg pasta.')).toBeOnTheScreen();
      expect(
        await screen.findByText(
          'We couldn’t split this one. Tap Split where this starts: Mix the dough.',
        ),
      ).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

      await act(() => useDraft.getState().split(20));
      await act(() => useDraft.getState().split(40));
      expect(stepAt(20)).toMatchObject({ text: 'Mix the dough.', touched: true });
      expect(stepAt(20).ingredients.map((l) => l.name)).toEqual(['bread flour', 'eggs', 'basil']);
      expect(stepAt(40).text).toBe('Roll it out.');
      expect(screen.getByRole('button', { name: 'Next' })).not.toBeDisabled();
      expect(useDraft.getState()).toMatchObject({ title: 'Pasta', serves: 2, leftover: [] });
    });

    it('keeps ingredients that came with no steps for the first step there is', async () => {
      says(
        { type: 'recipe', title: '', description: '', serves: null },
        { type: 'leftover', ingredients: [flour] },
        { type: 'done' },
      );
      await paste('350g bread flour');
      expect(
        await screen.findByText('Got your ingredients. We’ll find the steps in your video.'),
      ).toBeOnTheScreen();
      await act(() => useDraft.getState().split(20));
      expect(stepAt(20).ingredients).toEqual([flour]);
    });

    it('says so when it isn’t a recipe, and lets you change it', async () => {
      says({ type: 'not-recipe' });
      await paste('hello');
      expect(await screen.findByText(/doesn’t look like a recipe/)).toBeOnTheScreen();
      await fireEvent.changeText(screen.getByDisplayValue('hello'), 'hello there');
      expect(screen.queryByText(/doesn’t look like a recipe/)).toBeNull();
    });

    it('keeps the text, and no half recipe, when the connection drops midway', async () => {
      says(
        { type: 'recipe', title: 'Pasta', description: '', serves: null },
        { type: 'step', text: 'Mix the dough.', ingredients: [] },
      );
      await paste('my notes');
      expect(await screen.findByText(/didn’t go through/)).toBeOnTheScreen();
      expect(screen.getByDisplayValue('my notes')).toBeOnTheScreen();
      expect(useDraft.getState()).toMatchObject({ title: '', steps: [{ start: 0 }] });
      expect(useDraft.getState().steps).toHaveLength(1);
      expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
    });

    it('stops, and forgets what comes after', async () => {
      let send = (_line: RecipeLine) => {};
      jest.spyOn(source, 'readRecipe').mockImplementation((_t, onLine) => {
        send = onLine;
        return new Promise(() => {});
      });
      await paste('my notes');
      await fireEvent.press(await screen.findByRole('button', { name: 'Stop' }));
      await act(() => send({ type: 'step', text: 'Late.', ingredients: [] }));
      expect(screen.getByDisplayValue('my notes')).toBeOnTheScreen();
      expect(useDraft.getState().steps).toHaveLength(1);
    });

    it('keeps what you were writing as a draft, which opens on the box again', async () => {
      await act(() => start());
      await renderRoutes(routes, '/create');
      await act(async () => router.push('/create/recipe'));
      await fireEvent.changeText(await screen.findByLabelText('Your recipe'), 'half a recipe');
      await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(useDrafts.getState().drafts).toHaveLength(1));
      const [draft] = useDrafts.getState().drafts;
      expect(draftScreen(draft)).toBe(`/create/recipe?draft=${draft.id}`);
      await act(() => useDraft.getState().reset());
      await act(async () => router.push(draftScreen(draft)));
      expect(await screen.findByDisplayValue('half a recipe')).toBeOnTheScreen();
    });

    it('keeps what you write while the phone is still preparing the video', async () => {
      await act(() => useDraft.getState().prepare());
      await act(() => useDraft.getState().setRecipe('early notes'));
      await act(() => start());
      expect(useDraft.getState()).toMatchObject({
        recipe: 'early notes',
        preparing: false,
        clip: { duration: 120 },
      });
    });
  });

  describe('Salt splitting the video', () => {
    const video = { uri: 'file:///clip.mp4', duration: 120, hue: 0 };
    const eggs = { qty: null, unit: '', name: 'eggs' };
    const split = {
      ...{ title: 'Omelette', description: 'A quick omelette.', leftover: [] },
      steps: [
        { start: 6, text: 'Beat the eggs.', ingredients: [eggs], sure: true },
        { start: 30, text: 'Fry.', ingredients: [], sure: false },
      ],
    };
    const open = async () => {
      await act(() => start(video));
      await renderRoutes(routes, '/create/chapters');
    };
    const words = () => useDraft.getState().steps.map((s) => [s.start, s.text]);
    const all = [
      [0, 'A quick omelette.'],
      [6, 'Beat the eggs.'],
      [30, 'Fry.'],
    ];
    beforeEach(() => {
      useDrafts.setState({ drafts: [] });
      jest.spyOn(reading, 'readFrames').mockResolvedValue([{ time: 0, jpeg: 'x' }]);
      jest.spyOn(sound, 'readSound').mockResolvedValue(null);
    });
    afterEach(() => jest.restoreAllMocks());

    it('fills in the steps, says what it did and marks what to check; Next works at once', async () => {
      const ask = jest.spyOn(source, 'splitVideo').mockResolvedValue(split);
      await open();
      expect(
        await screen.findByText('We split your video, wrote the steps and added ingredients.'),
      ).toBeOnTheScreen();
      expect(ask.mock.calls[0][0]).toMatchObject({ length: 120, written: [], leftover: [] });
      expect(words()).toEqual(all);
      await fireEvent.press(screen.getByRole('button', { name: 'Step 2' }));
      expect(await screen.findByText('Check this cut')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
      expect(screen).toHavePathname('/create/details');
      expect(useDraft.getState().title).toBe('Omelette');
    });

    it('leaves the video to you when there’s no connection', async () => {
      jest.spyOn(source, 'splitVideo').mockRejectedValue(new Error('offline'));
      await open();
      expect(await screen.findByText(/We couldn’t split this one/)).toBeOnTheScreen();
      expect(useDraft.getState().steps).toHaveLength(1);
    });

    it('keeps cuts you made while it was working', async () => {
      let done = (_: typeof split) => {};
      jest.spyOn(source, 'splitVideo').mockReturnValue(new Promise((r) => (done = r)));
      await open();
      expect(await screen.findByText('Splitting your video')).toBeOnTheScreen();
      await act(() => useDraft.getState().split(50));
      await act(async () => done(split));
      expect(words()).toEqual([
        [0, ''],
        [50, ''],
      ]);
    });

    describe('with a voiceover', () => {
      const cues = [{ start: 8, end: 9, text: 'First, beat two eggs.' }];
      const said = { bytes: new Uint8Array(1), seconds: 120, shift: 0.5 };
      const checked = {
        differs: [],
        steps: [
          { ...split.steps[0], of: [0], start: 9, text: 'Beat two eggs.' },
          { ...split.steps[1], of: [1], text: 'Fry until set.' },
        ],
      };
      beforeEach(() => {
        jest.spyOn(sound, 'readSound').mockResolvedValue(said);
        jest.spyOn(source, 'splitVideo').mockResolvedValue(split);
      });

      it('waits for it, and shows one answer that goes by both', async () => {
        let hear = (_: typeof cues) => {};
        jest.spyOn(source, 'hearSound').mockReturnValue(new Promise((r) => (hear = r)));
        const check = jest.spyOn(source, 'listenTo').mockResolvedValue(checked);
        await open();
        // The pictures are done; nothing shows until the voice is too.
        expect(await screen.findByText('Splitting your video')).toBeOnTheScreen();
        expect(words()).toEqual([[0, '']]);
        await act(async () => hear(cues));
        await screen.findByText(/^We split your video/);
        expect(words()).toEqual([
          [0, 'A quick omelette.'],
          [9, 'Beat two eggs.'],
          [30, 'Fry until set.'],
        ]);
        // Times in the video, not in the sound.
        expect(check.mock.calls[0][0].cues).toEqual([{ ...cues[0], start: 8.5, end: 9.5 }]);
      });

      it('goes by the pictures alone when the voice can’t be had', async () => {
        jest.spyOn(source, 'hearSound').mockRejectedValue(new Error('busy'));
        await open();
        await screen.findByText(/^We split your video/);
        expect(words()).toEqual(all);
      });

      it('stops waiting for a late one, and changes nothing when it comes', async () => {
        jest.useFakeTimers();
        let hear = (_: typeof cues) => {};
        jest.spyOn(source, 'hearSound').mockReturnValue(new Promise((r) => (hear = r)));
        const check = jest.spyOn(source, 'listenTo');
        await open();
        for (let i = 0; i < 14; i++) await act(async () => jest.advanceTimersByTime(1000));
        expect(words()).toEqual(all);
        await act(async () => hear(cues));
        for (let i = 0; i < 3; i++) await act(async () => jest.advanceTimersByTime(1000));
        expect(words()).toEqual(all);
        expect(check).not.toHaveBeenCalled();
      });

      it('asks which amount is right when you say another than you wrote', async () => {
        const salt = { qty: 1, unit: 'tsp', name: 'salt' };
        const step = { start: 6, text: 'Season.', ingredients: [salt], sure: true };
        jest.spyOn(source, 'splitVideo').mockResolvedValue({ ...split, steps: [step] });
        jest.spyOn(source, 'hearSound').mockResolvedValue(cues);
        jest.spyOn(source, 'listenTo').mockResolvedValue({
          steps: [{ ...step, of: [0] }],
          differs: [{ step: 0, ingredient: 0, qty: 2, unit: 'tsp' }],
        });
        await act(() => start(video));
        await act(() =>
          useDraft.setState((d) => ({
            steps: [...d.steps, newStep(null, { text: 'Season.', ingredients: [salt] })],
          })),
        );
        await renderRoutes(routes, '/create/chapters');
        await screen.findByText('We split your video.');
        await fireEvent.press(await screen.findByRole('button', { name: 'Step 1' }));
        expect(await screen.findByText('salt: you say 2 tsp in the video')).toBeOnTheScreen();
        expect(screen.getByRole('button', { name: 'Keep 1 tsp' })).toBeOnTheScreen();
        await fireEvent.press(screen.getByRole('button', { name: 'Use 2 tsp' }));
        expect(stepAt(6).ingredients).toEqual([{ ...salt, qty: 2 }]);
        expect(screen.queryByText(/you say/)).toBeNull();
      });
    });

    it('splits a draft that was closed midway when it opens again', async () => {
      const ask = jest.spyOn(source, 'splitVideo').mockReturnValue(new Promise(() => {}));
      await act(() => start({ duration: 120, hue: 0 }));
      await act(() =>
        useDraft.setState((d) => ({ steps: [...d.steps, newStep(null, { text: 'Mix.' })] })),
      );
      await renderRoutes(routes, '/create');
      await act(async () => router.push('/create/chapters'));
      await screen.findByText('Splitting your video');
      await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(useDrafts.getState().drafts).toHaveLength(1));
      await act(() => useDraft.getState().reset());
      ask.mockResolvedValue({ ...split, steps: [{ ...split.steps[1], text: 'Mix.' }] });
      const [draft] = useDrafts.getState().drafts;
      await act(async () => router.push(draftScreen(draft)));
      await screen.findByText(/^We split your video/);
      expect(words()).toEqual([
        [0, 'A quick omelette.'],
        [30, 'Mix.'],
      ]);
    });
  });

  it.each([
    [false, { qty: null, unit: '', name: 'soy sauce' }],
    [true, { qty: 1, unit: 'tbsp', name: 'soy sauce' }],
  ])('publishes estimated amounts you confirm, and the rest if on: %s', async (on, soy) => {
    const save = jest.spyOn(source, 'publishRecipe');
    const guess = (qty: number, name: string) => ({
      ...{ qty, unit: 'tbsp', name },
      guess: true as const,
    });
    await act(() => start());
    await act(() =>
      useDraft.setState({
        ...{ intro: false, title: 'Curry', auto: 'settled' },
        steps: cut([0], ['Mix.'], [[guess(2, 'oil'), guess(1, 'soy sauce')]]),
      }),
    );
    await renderRoutes(routes, '/create/chapters');
    // Returning on a row makes its amount yours.
    await fireEvent.press(await screen.findByRole('button', { name: 'Edit oil, about 2 tbsp' }));
    await fireEvent(await screen.findByLabelText('Change the ingredient'), 'submitEditing');
    expect(await screen.findByRole('button', { name: 'Edit oil, 2 tbsp' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Next' }));
    const toggle = await screen.findByLabelText('Use estimated amounts');
    if (on) await fireEvent(toggle, 'valueChange', true);
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    expect(save.mock.lastCall![0].chapters[0].ingredients).toEqual([
      { qty: 2, unit: 'tbsp', name: 'oil' },
      soy,
    ]);
    jest.restoreAllMocks();
  });

  describe('fixing the split', () => {
    const open = async (starts: number[], words: string[]) => {
      await act(() => start());
      await act(() => useDraft.setState({ steps: cut(starts, words), auto: 'settled' }));
      await renderRoutes(routes, '/create/chapters');
      await screen.findByLabelText(/^Describe /);
    };
    const words = () => useDraft.getState().steps.map((s) => s.text);
    const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

    it('asks which neighbour to merge with, and can undo', async () => {
      await open([0, 20, 40, 60], ['Hi', 'Mix.', 'Knead.', 'Bake.']);
      await press('Step 2');
      await press('Unsplit Step 2');
      expect(screen.getByText('Merge with which step?')).toBeOnTheScreen();
      await press('Step 3');
      expect(words()).toEqual(['Hi', 'Mix.', 'Knead. Bake.']);
      await press('Undo merge');
      expect(words()).toEqual(['Hi', 'Mix.', 'Knead.', 'Bake.']);
    });

    it('changes nothing if you cancel or tap another step', async () => {
      await open([0, 20, 40, 60], ['Hi', 'Mix.', 'Knead.', 'Bake.']);
      await press('Step 1');
      await press('Unsplit Step 1');
      await press('Step 3');
      expect(screen.queryByText('Merge with which step?')).toBeNull();
      await press('Unsplit Step 1');
      await press('Cancel');
      expect(words()).toHaveLength(4);
    });

    it('merges at once with only one neighbour', async () => {
      await open([0, 20, 40], ['Hi', 'Mix.', 'Bake.']);
      await press('Step 2');
      await press('Unsplit Step 2');
      expect(words()).toEqual(['Hi', 'Mix. Bake.']);
      expect(screen.getByRole('button', { name: 'Undo merge' })).toBeOnTheScreen();
    });

    it('moves a cut by half a second with VoiceOver', async () => {
      await open([0, 20, 40], ['Hi', 'Mix.', 'Bake.']);
      const bar = screen.getByLabelText('Start of Step 1');
      expect(bar).toHaveAccessibilityValue({ text: '0:20' });
      await fireEvent(bar, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
      expect(useDraft.getState().steps[1]).toMatchObject({ start: 20.5, touched: true });
    });
  });

  describe('closing before publishing', () => {
    const open = async (path = '/create') => {
      await renderRoutes(routes, path);
      if (path === '/create') {
        await fireEvent.press(screen.getByRole('button', { name: 'Sample video, 3:24' }));
        await fireEvent.press(await screen.findByRole('button', { name: 'Skip' }));
      }
      return screen.findByLabelText(/^Describe /);
    };
    const close = () => fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    beforeEach(() => useDrafts.setState({ drafts: [] }));

    it('goes back to the gallery and keeps no draft of a video nothing was done to', async () => {
      await open();
      await close();
      expect(screen).toHavePathname('/create');
      expect(useDrafts.getState().drafts).toEqual([]);
    });

    it('saves your work as a draft, which opens again as you left it and saves over itself', async () => {
      const words = await open();
      await fireEvent.changeText(words, 'Biscuits');
      await close();
      expect(screen).toHavePathname('/create');
      await waitFor(() => expect(useDrafts.getState().drafts).toHaveLength(1));
      const [draft] = useDrafts.getState().drafts;
      expect(draft).toMatchObject({ owner: useMe.getState().id, duration: 204 });

      await act(() => useDraft.getState().reset());
      await act(async () => router.push(`/create/chapters?draft=${draft.id}`));
      await fireEvent.changeText(await screen.findByDisplayValue('Biscuits'), 'Best biscuits');
      await close();
      await waitFor(() =>
        expect(useDrafts.getState().drafts[0].steps.map((x) => x.text)).toEqual(['Best biscuits']),
      );
      expect(useDrafts.getState().drafts).toHaveLength(1);
    });

    it('takes a draft off your profile once it is published', async () => {
      const words = await open();
      await fireEvent.changeText(words, 'Biscuits');
      await close();
      await waitFor(() => expect(useDrafts.getState().drafts).toHaveLength(1));
      const [draft] = useDrafts.getState().drafts;
      await act(async () => router.push(`/create/chapters?draft=${draft.id}`));
      await screen.findByDisplayValue('Biscuits');
      await act(() => useDraft.setState({ title: 'Biscuits' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
      await fireEvent.press(await screen.findByRole('button', { name: 'Publish' }));
      expect(useDrafts.getState().drafts).toEqual([]);
    });
  });

  it('keeps Publish disabled until a title and says why when tapped', async () => {
    await act(() => start());
    await renderRoutes(routes, '/create/details');

    const publish = await screen.findByRole('button', { name: 'Publish' });
    expect(publish).toBeDisabled();
    await fireEvent.press(publish);
    expect(screen.getByText('Add a title first')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByPlaceholderText('Name your recipe'), 'Lemon soup');
    expect(screen.getByRole('button', { name: 'Publish' })).not.toBeDisabled();
  });

  it('asks for payouts before publishing a paid recipe and opens the payouts sheet', async () => {
    await act(() => start());
    await act(() => useDraft.setState({ title: 'Lemon soup', access: 'paid' }));
    await renderRoutes(routes, '/create/details');

    const publish = await screen.findByRole('button', { name: 'Publish' });
    expect(publish).toBeDisabled();
    await fireEvent.press(publish);
    expect(screen.getByText('Set up payouts first')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Continue to Stripe' })).toBeOnTheScreen();
  });

  it('sets up payouts from the sheet and lets a paid recipe publish', async () => {
    resetMe();
    await act(() => useMe.setState({ payoutsReady: false }));
    await act(() => start());
    await act(() => useDraft.setState({ title: 'Lemon soup', access: 'paid' }));
    await renderRoutes(routes, '/create/details');

    const publish = await screen.findByRole('button', { name: 'Publish' });
    expect(publish).toBeDisabled();
    await fireEvent.press(publish);
    expect(screen.getByText('Set up payouts first')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Continue to Stripe' }));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Continue to Stripe' })).toBeNull(),
    );
    expect(useMe.getState().payoutsReady).toBe(true);
    expect(screen.queryByText('Set up payouts first')).toBeNull();
    expect(screen.getByRole('button', { name: 'Publish' })).not.toBeDisabled();
  });

  it('publishes a new recipe, then shows it in the feed with its chapters and ingredients', async () => {
    await act(() => start());
    await act(() =>
      useDraft.setState({
        title: 'Lemon soup',
        description: 'Bright and quick.',
        steps: cut(
          [0, 20],
          ['Whisk everything together.', 'Simmer until glossy.'],
          [[], [{ qty: 2, unit: '', name: 'eggs' }]],
        ),
        intro: true,
        access: 'free',
      }),
    );
    const view = await renderRoutes(routes, '/create/details');
    await screen.findByText('Title *');

    await userEvent.setup().press(screen.getByRole('button', { name: 'Publish' }));
    // Home at once, with the post there while it's saved; then it opens like any recipe.
    expect(view.getPathname()).toBe('/');
    expect(await screen.findByText('Lemon soup')).toBeOnTheScreen();
    await fireEvent.press(
      await screen.findByRole('link', { name: 'Open Lemon soup' }, { timeout: 4000 }),
    );
    // The player shows the chapter on screen; the full recipe lives in cook mode.
    expect((await screen.findAllByText('Whisk everything together.')).length).toBeGreaterThan(0);
    await act(() => router.back());
    expect(screen.getByText('New on salt')).toBeOnTheScreen();
  });
});

describe('Emailing subscribers on publish', () => {
  afterEach(() => {
    ME.subscribers = 0;
    jest.restoreAllMocks();
  });

  it('hides the toggle when you have no subscribers', async () => {
    await act(() => start());
    await renderRoutes(routes, '/create/details');
    await screen.findByRole('button', { name: 'Publish' });
    expect(screen.queryByLabelText('Email this to my subscribers')).toBeNull();
  });

  it('starts at your default, and publishing with it on emails your subscribers', async () => {
    ME.subscribers = 3;
    const notify = jest.spyOn(data, 'notifySubscribers');
    await act(() => start());
    await act(() => useDraft.setState({ title: 'Lemon soup', access: 'free' }));
    const view = await renderRoutes(routes, '/create/details');
    const toggle = await screen.findByLabelText('Email this to my subscribers');
    expect(toggle.props.value).toBe(true);

    await userEvent.setup().press(screen.getByRole('button', { name: 'Publish' }));
    expect(view.getPathname()).toBe('/');
    await waitFor(() => expect(notify).toHaveBeenCalledWith(expect.stringMatching(/^r-/)));
  });

  it("doesn't email when you turn it off, or when your default is off", async () => {
    ME.subscribers = 3;
    ME.emailOnPublish = false;
    const notify = jest.spyOn(data, 'notifySubscribers');
    await act(() => start());
    await act(() => useDraft.setState({ title: 'Lemon soup', access: 'free' }));
    const view = await renderRoutes(routes, '/create/details');
    expect((await screen.findByLabelText('Email this to my subscribers')).props.value).toBe(false);
    await userEvent.setup().press(screen.getByRole('button', { name: 'Publish' }));
    expect(view.getPathname()).toBe('/');
    await waitFor(() =>
      expect(Object.keys(usePendingUploads.getState().byRecipe).length === 0).toBe(true),
    );
    expect(notify).not.toHaveBeenCalled();
  });
});

describe('New recipe accessibility', () => {
  it('labels every pressable on the camera roll', async () => {
    await renderRoutes(routes, '/create');
    await screen.findByText('Recents');
    expectAccessiblePressables();
    expect(screen.getByRole('button', { name: 'Browse all videos' })).toBeOnTheScreen();
  });

  it('exposes the chapter controls with roles, labels and states', async () => {
    await act(() => start());
    await renderRoutes(routes, '/create/chapters');
    await screen.findByLabelText('Describe Intro');

    expect(screen.getByRole('button', { name: 'Split' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'Video has an introduction' })).toBeChecked();
  });

  it('labels every pressable on chapters', async () => {
    await act(() => start());
    await renderRoutes(routes, '/create/chapters');
    await screen.findByLabelText('Describe Intro');
    expectAccessiblePressables();
  });

  it('labels every pressable in the chapter composer', async () => {
    await act(() => start());
    await renderRoutes(routes, '/create/chapters');
    await fireEvent(await screen.findByLabelText('Describe Intro'), 'focus');
    expectAccessiblePressables();
  });

  it('labels every pressable on details and reports the access and serving states', async () => {
    await act(() => start());
    await act(() => useDraft.setState({ title: 'Lemon soup', serves: 1 }));
    await renderRoutes(routes, '/create/details');
    await screen.findByText('Title *');

    expect(screen.getByRole('radio', { name: /^Free/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /^Paid/ })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Fewer' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'More' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Publish' })).not.toBeDisabled();
    expectAccessiblePressables();

    await fireEvent.press(screen.getByRole('radio', { name: /^Paid/ }));
    expect(screen.getByRole('radio', { name: /^Paid/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /^Free/ })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
  });

  it('labels every pressable in the payouts sheet', async () => {
    await act(() => start());
    await act(() => useDraft.setState({ title: 'Lemon soup', access: 'paid' }));
    await renderRoutes(routes, '/create/details');
    await fireEvent.press(await screen.findByRole('button', { name: 'Publish' }));
    expectAccessiblePressables();
  });
});

describe('New recipe edge cases', () => {
  it('refuses a split at the very start and keeps the single zero-time chapter', async () => {
    await act(() => start());
    await renderRoutes(routes, '/create/chapters');
    await screen.findByLabelText('Describe Intro');
    expect(screen.getByText('0:00 / 2:00')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Split' }));
    expect(screen.getByText('Too close to another split')).toBeOnTheScreen();
    expect(screen.getByLabelText('Describe Intro')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Step 1' })).toBeNull();
  });

  it('accepts a long title and enables Publish', async () => {
    const title =
      'Grandma’s slow-roasted tomato and garlic soup with butter beans and a lemon parsley finish';
    await act(() => start());
    await renderRoutes(routes, '/create/details');
    await screen.findByText('Title *');

    await fireEvent.changeText(screen.getByPlaceholderText('Name your recipe'), title);
    expect(screen.getByDisplayValue(title)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Publish' })).not.toBeDisabled();
  });
});

describe('Video upload', () => {
  it('shows a skeleton with "Preparing your video" while the picked video is prepared', async () => {
    useDraft.getState().prepare();
    await renderRoutes(routes, '/create/chapters');
    expect(screen.getByRole('progressbar', { name: 'Preparing your video' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
  });

  it('opens the editor once the video is ready and uploads it in the background', async () => {
    jest.useFakeTimers();
    useDraft.getState().prepare();
    await renderRoutes(routes, '/create/chapters');
    await act(async () => {
      useDraft.getState().start({ uri: 'file:///clip.mp4', duration: 60, hue: 0 });
      useDraft.getState().startUpload();
    });
    expect(screen.getByRole('button', { name: 'Next' })).toBeOnTheScreen();
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    // It uploads quietly in the background: no bar over the video.
    expect(useDraft.getState().upload?.progress).toBeGreaterThan(0);
    expect(screen.queryByText(/Uploading video/)).toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(useDraft.getState().upload?.id).toMatch(/^sample-upload-/);
    expect(screen.queryByText(/Uploading video/)).toBeNull();
    jest.useRealTimers();
  });

  it('cancels the upload when the draft is reset', async () => {
    jest.useFakeTimers();
    useDraft.getState().start({ uri: 'file:///clip.mp4', duration: 60, hue: 0 });
    useDraft.getState().startUpload();
    useDraft.getState().reset();
    await act(async () => {
      jest.advanceTimersByTime(6000);
    });
    expect(useDraft.getState().upload).toBeNull();
    jest.useRealTimers();
  });
});
