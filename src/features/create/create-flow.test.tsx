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
import { DetailsScreen } from './details-screen';
import { source } from '@/data/source';
import { useDrafts } from '@/lib/drafts';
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
    await fireEvent(screen.getByLabelText('Change the ingredient'), 'submitEditing');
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

  describe('closing before publishing', () => {
    const open = async (path = '/create') => {
      await renderRoutes(routes, path);
      if (path === '/create')
        await fireEvent.press(screen.getByRole('button', { name: 'Sample video, 3:24' }));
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
