/// <reference types="jest" />

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import { Linking } from 'react-native';

import { useMe } from '@/data';
import { SAMPLE_COMMENTS, SAMPLE_RECIPES } from '@/data/sample';

import { useNowPlaying } from '@/lib/now-playing';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderLoaded, renderRoutes, resetMe } from '../../../test/render';
import { RecipeFeed } from './recipe-feed';

const reanimated = require('react-native-reanimated') as { useReducedMotion: () => boolean };
reanimated.useReducedMotion = () => false;

const seedRecipes: typeof SAMPLE_RECIPES = JSON.parse(JSON.stringify(SAMPLE_RECIPES));
const seedComments: typeof SAMPLE_COMMENTS = JSON.parse(JSON.stringify(SAMPLE_COMMENTS));

function resetSamples() {
  SAMPLE_RECIPES.splice(0, SAMPLE_RECIPES.length, ...JSON.parse(JSON.stringify(seedRecipes)));
  Object.keys(SAMPLE_COMMENTS).forEach((id) => delete SAMPLE_COMMENTS[id]);
  Object.assign(SAMPLE_COMMENTS, JSON.parse(JSON.stringify(seedComments)));
}

beforeEach(() => {
  resetMe();
  resetSamples();
});

const routes = {
  'recipe/[id]': RecipeFeed,
  'subscribe/[id]': () => null,
  'cook/[id]': () => null,
  'sign-in': () => null,
};

const subscribeTo = (...ids: string[]) => act(() => useMe.setState({ subscriptions: ids }));

describe('Recipe functionality', () => {
  it('opened for a comment, stands still at its step with that step’s comments up', async () => {
    useNowPlaying.getState().setTalkAt('r-cake', { point: 'm5', step: { number: 1, moment: 8 } });
    await renderRoutes(routes, '/recipe/r-cake');
    expect(await screen.findByText('2 comments on step 1')).toBeOnTheScreen();
    expect(screen.getByText(/Mine tears/)).toBeOnTheScreen();
    // From the rail they're all of the recipe's.
    await fireEvent.press(screen.getAllByRole('button', { name: /^Comments/ })[0]);
    expect(await screen.findByText('2 comments')).toBeOnTheScreen();
  });

  it('shows the title, creator, follow button and chapter line of a free recipe', async () => {
    await renderRoutes(routes, '/recipe/r-gnocchi');
    expect(await screen.findByText('Pork belly egg biscuit')).toBeOnTheScreen();
    expect(screen.getByText('Theo cooks')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Follow' })).toBeOnTheScreen();
    expect(screen.getByText('Intro')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Roast pork belly until it crackles, then stack it on a biscuit with jam, cheese and an egg.',
      ),
    ).toBeOnTheScreen();
  });

  it('credits a licensed video, as a link when the credit has an address', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const recipe = SAMPLE_RECIPES.find((r) => r.id === 'r-gnocchi')!;
    recipe.credit = 'Video: Serious Eats, CC BY 3.0 https://commons.wikimedia.org/?curid=1';
    await renderRoutes(routes, '/recipe/r-gnocchi');
    await fireEvent.press(
      await screen.findByRole('link', { name: 'Video: Serious Eats, CC BY 3.0' }),
    );
    expect(openURL).toHaveBeenCalledWith('https://commons.wikimedia.org/?curid=1');
    openURL.mockRestore();
  });

  it('shows a credit without an address as plain words, and none when there is none', async () => {
    const recipe = SAMPLE_RECIPES.find((r) => r.id === 'r-gnocchi')!;
    const view = await renderRoutes(routes, '/recipe/r-gnocchi');
    expect(await screen.findByText(recipe.credit!)).toBeOnTheScreen();
    expect(screen.queryByRole('link', { name: recipe.credit })).toBeNull();
    await view.unmount();
    delete recipe.credit;
    await renderRoutes(routes, '/recipe/r-gnocchi');
    expect(await screen.findByText('Theo cooks')).toBeOnTheScreen();
    expect(screen.queryByText(/^Video:/)).toBeNull();
  });

  it('goes a chapter on from the right third and back from the left third', async () => {
    await renderRoutes(routes, '/recipe/r-gnocchi');
    const video = await screen.findByRole('button', { name: 'Play or pause' });
    // The test screen is a 393-wide phone.
    await fireEvent.press(video, { nativeEvent: { locationX: 380 } });
    expect(await screen.findByText('Step 1')).toBeOnTheScreen();
    await fireEvent.press(video, { nativeEvent: { locationX: 10 } });
    expect(await screen.findByText('Intro')).toBeOnTheScreen();
  });

  it('moves by a step with a screen reader', async () => {
    await renderRoutes(routes, '/recipe/r-gnocchi');
    const bar = await screen.findByRole('adjustable', { name: 'Chapters' });
    expect(bar).toHaveAccessibilityValue({ text: 'Intro · 0:00' });
    const swipe = (actionName: string) =>
      fireEvent(bar, 'accessibilityAction', { nativeEvent: { actionName } });
    await swipe('increment');
    expect(await screen.findByText('Step 1')).toBeOnTheScreen();
    await swipe('decrement');
    expect(await screen.findByText('Intro')).toBeOnTheScreen();
  });

  it('asks to subscribe when moved past the end of the preview', async () => {
    await renderRoutes(routes, '/recipe/r-chicken');
    const bar = await screen.findByRole('adjustable', { name: 'Chapters' });
    for (let i = 0; i < 6 && screen.queryByText('Subscribe for more') === null; i++)
      await fireEvent(bar, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(await screen.findByText('Subscribe for more')).toBeOnTheScreen();
  });

  it('shows the like, comments and calendar rail and toggles them', async () => {
    await renderRoutes(routes, '/recipe/r-gnocchi');
    const like = await screen.findByRole('button', { name: 'Like' });
    expect(within(like).getByText('9')).toBeOnTheScreen();
    const comments = screen.getByRole('button', { name: 'Comments' });
    expect(within(comments).getByText('0')).toBeOnTheScreen();
    const add = screen.getByRole('button', { name: 'Add to calendar' });

    await fireEvent.press(like);
    expect(screen.getByRole('button', { name: 'Unlike' })).toBeSelected();
    expect(
      within(screen.getByRole('button', { name: 'Unlike' })).getByText('10'),
    ).toBeOnTheScreen();

    await fireEvent.press(add);
    expect(screen.getByRole('button', { name: 'On your calendar' })).toBeSelected();
  });

  it('lists comments and posts a new one', async () => {
    await subscribeTo('c-maria');
    await renderRoutes(routes, '/recipe/r-chicken');
    await screen.findByText('Crispy fried chicken cutlet');
    await fireEvent.press(screen.getByRole('button', { name: 'Comments' }));
    expect(await screen.findByText('3 comments')).toBeOnTheScreen();
    expect(
      screen.getByText('Made this twice this week. The three-hour marinade is everything.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Post' })).toBeDisabled();

    await fireEvent.changeText(screen.getByPlaceholderText('Add a comment'), 'Looks great');
    await fireEvent.press(screen.getByRole('button', { name: 'Post' }));
    expect(await screen.findByText('Looks great')).toBeOnTheScreen();
    expect(screen.getByText('4 comments')).toBeOnTheScreen();
  });

  it('opens sign in when a signed-out person taps like', async () => {
    await act(() => useMe.setState({ signedIn: false }));
    await renderRoutes(routes, '/recipe/r-gnocchi');
    await screen.findByText('Pork belly egg biscuit');
    await fireEvent.press(screen.getByRole('button', { name: 'Like' }));
    expect(screen).toHavePathname('/sign-in');
  });

  it('asks a non-subscriber to subscribe from Start cooking on a paid recipe', async () => {
    await renderRoutes(routes, '/recipe/r-chicken');
    await screen.findByText('Crispy fried chicken cutlet');
    await fireEvent.press(screen.getByRole('button', { name: 'Start cooking' }));
    expect(screen).toHavePathname('/subscribe/c-maria');
  });

  it('shows what a locked recipe without an intro is, and none of its steps', async () => {
    const recipe = SAMPLE_RECIPES.find((r) => r.id === 'r-chicken')!;
    // As the server answers: no chapters, since the first is a paid step.
    jest.replaceProperty(recipe, 'intro', false);
    jest.replaceProperty(recipe, 'chapters', []);
    await renderRoutes(routes, '/recipe/r-chicken');
    await screen.findByText('Crispy fried chicken cutlet');
    expect(screen.getByText(recipe.description)).toBeOnTheScreen();
    expect(screen.queryByText(/^Step/)).toBeNull();
    expectAccessiblePressables();
    jest.restoreAllMocks();
  });

  it('plays the first 10 seconds of a paid recipe, past the intro, then asks to subscribe', async () => {
    jest.useFakeTimers();
    await renderLoaded(routes, '/recipe/r-chicken', ['r-chicken']);
    const play = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
    // The intro ends at 4 seconds; the preview doesn't.
    await play(8000);
    expect(screen.queryByText('Subscribe for more')).toBeNull();
    await play(3000);
    expect(screen.getByText('Subscribe for more')).toBeOnTheScreen();
    jest.useRealTimers();
  });

  it('opens cook mode for a subscriber and hides follow', async () => {
    await subscribeTo('c-maria');
    await renderRoutes(routes, '/recipe/r-chicken');
    await screen.findByText('Crispy fried chicken cutlet');
    expect(screen.queryByRole('button', { name: 'Follow' })).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Start cooking' }));
    expect(screen).toHavePathname('/cook/r-chicken');
  });
});

describe('Recipe accessibility', () => {
  it('labels the rail controls and reports when they are on', async () => {
    await renderRoutes(routes, '/recipe/r-gnocchi');
    const like = await screen.findByRole('button', { name: 'Like' });
    expect(like).not.toBeSelected();
    expect(screen.getByRole('button', { name: 'Comments' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add to calendar' })).not.toBeSelected();
    await fireEvent.press(like);
    expect(screen.getByRole('button', { name: 'Unlike' })).toBeSelected();
  });

  it('reports the empty comment post button disabled', async () => {
    await renderRoutes(routes, '/recipe/r-gnocchi');
    await screen.findByText('Pork belly egg biscuit');
    await fireEvent.press(screen.getByRole('button', { name: 'Comments' }));
    await screen.findByText('No comments yet. Say something nice.');
    expect(screen.getByRole('button', { name: 'Post' })).toBeDisabled();
  });

  it('labels every pressable on a free recipe player', async () => {
    await renderRoutes(routes, '/recipe/r-gnocchi');
    await screen.findByText('Pork belly egg biscuit');
    expectAccessiblePressables();
  });

  it('labels every pressable on a paid recipe player', async () => {
    await renderRoutes(routes, '/recipe/r-chicken');
    await screen.findByText('Crispy fried chicken cutlet');
    expectAccessiblePressables();
  });

  it('labels every pressable when signed out', async () => {
    await act(() => useMe.setState({ signedIn: false }));
    await renderRoutes(routes, '/recipe/r-gnocchi');
    await screen.findByText('Pork belly egg biscuit');
    expectAccessiblePressables();
  });

  it('labels every pressable in the comments sheet', async () => {
    await renderRoutes(routes, '/recipe/r-gnocchi');
    await screen.findByText('Pork belly egg biscuit');
    await fireEvent.press(screen.getByRole('button', { name: 'Comments' }));
    await screen.findByText('No comments yet. Say something nice.');
    expectAccessiblePressables();
  });
});

describe('Recipe edge cases', () => {
  it('shows long recipe titles and creator names', async () => {
    const base = SAMPLE_RECIPES.find((recipe) => recipe.id === 'r-gnocchi')!;
    const creatorName = 'The Extremely Long Kitchen Collective of North Oakland';
    const title = 'Grandma slow-roasted tomato and saffron chicken with crispy potatoes';
    SAMPLE_RECIPES.push({
      ...base,
      id: 'r-long',
      title,
      access: 'free',
      creator: { ...base.creator, id: 'c-long', name: creatorName },
    });
    await renderRoutes(routes, '/recipe/r-long');
    expect(await screen.findByText(title)).toBeOnTheScreen();
    expect(screen.getByText(creatorName)).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: `${creatorName}'s page` })).toBeOnTheScreen();
  });

  it('shows zero counts and the no-comments copy', async () => {
    const base = SAMPLE_RECIPES.find((recipe) => recipe.id === 'r-gnocchi')!;
    SAMPLE_RECIPES.push({
      ...base,
      id: 'r-zero',
      title: 'Zero recipe',
      likes: 0,
      access: 'free',
    });
    await renderRoutes(routes, '/recipe/r-zero');
    await screen.findByText('Zero recipe');
    expect(within(screen.getByRole('button', { name: 'Like' })).getByText('0')).toBeOnTheScreen();
    expect(
      within(screen.getByRole('button', { name: 'Comments' })).getByText('0'),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Comments' }));
    expect(await screen.findByText('No comments yet. Say something nice.')).toBeOnTheScreen();
    expect(screen.getByText('Comments')).toBeOnTheScreen();
  });

  it('says one comment for a single comment', async () => {
    await subscribeTo('c-kenji');
    await renderRoutes(routes, '/recipe/r-salmon');
    await screen.findByText('Salt onigiri');
    await fireEvent.press(screen.getByRole('button', { name: 'Comments' }));
    expect(await screen.findByText('1 comment')).toBeOnTheScreen();
    expect(
      screen.getByText('Salting the wrap instead of the rice changed my lunches.'),
    ).toBeOnTheScreen();
  });

  it('says how many comments there are when there are several', async () => {
    await subscribeTo('c-maria');
    await renderRoutes(routes, '/recipe/r-chicken');
    await screen.findByText('Crispy fried chicken cutlet');
    await fireEvent.press(screen.getByRole('button', { name: 'Comments' }));
    expect(await screen.findByText('3 comments')).toBeOnTheScreen();
  });
});

describe('Recipe in the player', () => {
  it('keeps the full recipe out of the player (it lives in cook mode)', async () => {
    await renderRoutes(routes, '/recipe/r-cake');
    await screen.findByText('Tandoor lavash');
    expect(screen.queryByRole('button', { name: 'Recipe' })).toBeNull();
  });
});

describe('Deleting your comment', () => {
  it('offers ⋯ only on your own comments and deletes after you confirm', async () => {
    const { Alert } = require('react-native') as typeof import('react-native');
    const alert = jest.spyOn(Alert, 'alert');
    await renderRoutes(routes, '/recipe/r-gnocchi');
    await screen.findByText('Pork belly egg biscuit');
    await fireEvent.press(screen.getByRole('button', { name: 'Comments' }));
    await screen.findByText('No comments yet. Say something nice.');
    await fireEvent.changeText(screen.getByPlaceholderText('Add a comment'), 'So good');
    await fireEvent.press(screen.getByRole('button', { name: 'Post' }));
    expect(await screen.findByText('So good')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Comment options' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Delete comment' }));
    const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    await act(async () => buttons.find((b) => b.text === 'Delete')?.onPress?.());
    await waitFor(() => expect(screen.queryByText('So good')).toBeNull());
    alert.mockRestore();
  });

  it('offers no Delete on other people’s comments', async () => {
    await act(() => useMe.setState({ subscriptions: ['c-maria'] }));
    await renderRoutes(routes, '/recipe/r-chicken');
    await screen.findByText('Crispy fried chicken cutlet');
    await fireEvent.press(screen.getByRole('button', { name: 'Comments' }));
    await screen.findByText('3 comments');
    expect(screen.queryByRole('button', { name: 'Comment options' })).toBeNull();
  });
});

describe('Step text', () => {
  it('toggles between two lines and the whole step on tap', async () => {
    await renderRoutes(routes, '/recipe/r-gnocchi');
    await screen.findByText('Pork belly egg biscuit');
    const text = screen.getByText(
      'Roast pork belly until it crackles, then stack it on a biscuit with jam, cheese and an egg.',
    );
    expect(text.props.numberOfLines).toBe(2);
    await fireEvent.press(text);
    expect(text.props.numberOfLines).toBeUndefined();
    await fireEvent.press(text);
    expect(text.props.numberOfLines).toBe(2);
  });
});

describe('Your own recipe', () => {
  const asTheo = () => act(() => useMe.setState({ id: 'c-theo' }));

  it('offers to edit and delete only to the recipe’s creator', async () => {
    await renderRoutes(routes, '/recipe/r-gnocchi');
    await fireEvent.press(await screen.findByRole('button', { name: 'Recipe options' }));
    expect(screen.getByRole('menuitem', { name: 'Report this recipe' })).toBeOnTheScreen();
    expect(screen.queryByRole('menuitem', { name: 'Edit' })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: 'Delete recipe' })).toBeNull();
  });

  it('opens on the new-recipe screen from Edit', async () => {
    await asTheo();
    await renderRoutes({ ...routes, 'create/overview': () => null }, '/recipe/r-gnocchi');
    await fireEvent.press(await screen.findByRole('button', { name: 'Recipe options' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Edit' }));
    expect(screen).toHavePathname('/create/overview');
    expect(screen).toHaveSearchParams({ edit: 'r-gnocchi' });
  });

  it('deletes the recipe after you confirm', async () => {
    const { Alert } = require('react-native') as typeof import('react-native');
    const alert = jest.spyOn(Alert, 'alert');
    await asTheo();
    await renderRoutes(routes, '/recipe/r-gnocchi');
    await screen.findByText('Pork belly egg biscuit');
    await fireEvent.press(screen.getByRole('button', { name: 'Recipe options' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Delete recipe' }));
    expect(alert).toHaveBeenCalledWith(
      'Delete this recipe?',
      expect.any(String),
      expect.any(Array),
    );
    const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    await act(async () => buttons.find((b) => b.text === 'Delete')?.onPress?.());
    await waitFor(() => expect(SAMPLE_RECIPES.some((r) => r.id === 'r-gnocchi')).toBe(false));
    alert.mockRestore();
  });
});
