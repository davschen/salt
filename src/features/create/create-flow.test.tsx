/// <reference types="jest" />

import 'react-native-gesture-handler/jestSetup';
import { act, fireEvent, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useMe } from '@/data';
import * as data from '@/data/recipes';
import { ME } from '@/data/sample';

import { HomeScreen } from '../home';
import { RecipeFeed } from '../recipe';
import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { CameraRollScreen } from './camera-roll-screen';
import { ChaptersScreen } from './chapters-screen';
import { DetailsScreen } from './details-screen';
import { useDraft } from './draft-store';

jest.mock('react-native-reanimated', () => {
  const { View, Text } = require('react-native');
  const Animated = { View, Text, createAnimatedComponent: (component: unknown) => component };
  return {
    __esModule: true,
    default: Animated,
    useReducedMotion: () => false,
    useSharedValue: (value: unknown) => ({ value }),
    useHandler: () => ({ context: {}, doDependenciesDiffer: false }),
    useEvent: () => () => {},
    setGestureState: () => {},
    isSharedValue: (value: unknown) => Boolean(value && typeof value === 'object'),
    useComposedEventHandler: () => () => {},
    useAnimatedStyle: (style: () => unknown) => style(),
  };
});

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

beforeEach(() => {
  resetMe();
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
    expect(await screen.findByRole('button', { name: 'Describe Intro' })).toBeOnTheScreen();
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
    await screen.findByRole('button', { name: 'Describe Intro' });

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
    await act(() => useDraft.setState({ marks: [0, 50] }));
    await renderRoutes(routes, '/create/chapters');

    const intro = await screen.findByRole('checkbox', { name: 'Video has an introduction' });
    expect(intro).toBeChecked();
    expect(screen.getByRole('button', { name: 'Describe Intro' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Step 1' })).toBeOnTheScreen();

    await fireEvent.press(intro);
    expect(screen.getByRole('checkbox', { name: 'Video has an introduction' })).not.toBeChecked();
    expect(screen.queryByRole('button', { name: 'Describe Intro' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Describe Step 1' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Step 1' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Step 2' })).toBeOnTheScreen();
  });

  it('offers an ingredients field for each step but not for the intro', async () => {
    await act(() => start());
    await act(() => useDraft.setState({ marks: [0, 50] }));
    await renderRoutes(routes, '/create/chapters');

    await fireEvent.press(await screen.findByRole('button', { name: 'Describe Intro' }));
    expect(
      screen.queryByPlaceholderText('Ingredients for this step, one per line (optional)'),
    ).toBeNull();
    await act(() => useDraft.getState().describe(0, 'Biscuits for breakfast'));
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Step 1' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Describe Step 1' }));
    const ingredients = screen.getByPlaceholderText(
      'Ingredients for this step, one per line (optional)',
    );
    await fireEvent.changeText(ingredients, '2 eggs\n1 tsp salt');
    expect(useDraft.getState().ingredients['50.00']).toBe('2 eggs\n1 tsp salt');
  });

  it('starts with the first chapter without words, and Next walks through them', async () => {
    await act(() => start());
    await act(() => useDraft.setState({ marks: [0, 20, 40] }));
    await renderRoutes(routes, '/create/chapters');

    // Tapping the panel opens the intro first: nothing before the playhead has words yet.
    await fireEvent.press(await screen.findByRole('button', { name: 'Describe Intro' }));
    await act(() => useDraft.getState().describe(0, 'Biscuits'));
    // Step 1 (up to the last split) still needs words: Next, not Done.
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    await act(() => useDraft.getState().describe(20, 'Mix'));
    // Step 2 runs to the end of the video: nothing left up to the last split, so Done.
    expect(screen.getByRole('button', { name: 'Done' })).toBeOnTheScreen();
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
        marks: [0, 20],
        intro: true,
        text: {
          '0.00': 'Whisk everything together.',
          '20.00': 'Simmer until glossy.',
        },
        ingredients: { '20.00': '2 eggs\n1½ tsp salt' },
        access: 'free',
      }),
    );
    const view = await renderRoutes(routes, '/create/details');
    await screen.findByText('Title *');

    await userEvent.setup().press(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(view.getPathname()).toMatch(/^\/recipe\/r-/));
    expect(await screen.findByText('Lemon soup')).toBeOnTheScreen();

    // The player shows the chapter on screen; the full recipe lives in cook mode.
    expect(screen.getAllByText('Whisk everything together.').length).toBeGreaterThan(0);

    await act(() => router.back());
    expect(screen).toHavePathname('/');
    expect(await screen.findByRole('link', { name: 'Open Lemon soup' })).toBeOnTheScreen();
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
    await waitFor(() => expect(view.getPathname()).toMatch(/^\/recipe\/r-/));
    expect(notify).toHaveBeenCalledWith(expect.stringMatching(/^r-/));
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
    await waitFor(() => expect(view.getPathname()).toMatch(/^\/recipe\/r-/));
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
    await screen.findByRole('button', { name: 'Describe Intro' });

    expect(screen.getByRole('button', { name: 'Split' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'Video has an introduction' })).toBeChecked();
  });

  it('labels every pressable on chapters', async () => {
    await act(() => start());
    await renderRoutes(routes, '/create/chapters');
    await screen.findByRole('button', { name: 'Describe Intro' });
    expectAccessiblePressables();
  });

  it('labels every pressable in the chapter composer', async () => {
    await act(() => start());
    await renderRoutes(routes, '/create/chapters');
    await fireEvent.press(await screen.findByRole('button', { name: 'Describe Intro' }));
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
    await screen.findByRole('button', { name: 'Describe Intro' });
    expect(screen.getByText('0:00 / 2:00')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Split' }));
    expect(screen.getByText('Too close to another split')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Describe Intro' })).toBeOnTheScreen();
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
