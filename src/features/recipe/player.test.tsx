/// <reference types="jest" />

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import { useMe } from '@/data';
import { SAMPLE_COMMENTS, SAMPLE_RECIPES } from '@/data/sample';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { RecipeScreen } from './recipe-screen';

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Icon = (props: object) => React.createElement(View, props);
  return new Proxy({}, { get: () => Icon });
});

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
  'recipe/[id]': RecipeScreen,
  'subscribe/[id]': () => null,
  'cook/[id]': () => null,
  'sign-in': () => null,
};

const subscribeTo = (...ids: string[]) => act(() => useMe.setState({ subscriptions: ids }));

describe('Recipe functionality', () => {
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

  it('shows the like, comments and save rail with counts and toggles them', async () => {
    await renderRoutes(routes, '/recipe/r-gnocchi');
    const like = await screen.findByRole('button', { name: 'Like' });
    expect(within(like).getByText('9')).toBeOnTheScreen();
    const comments = screen.getByRole('button', { name: 'Comments' });
    expect(within(comments).getByText('0')).toBeOnTheScreen();
    const save = screen.getByRole('button', { name: 'Save' });
    expect(within(save).getByText('3')).toBeOnTheScreen();

    await fireEvent.press(like);
    expect(screen.getByRole('button', { name: 'Unlike' })).toBeSelected();
    expect(
      within(screen.getByRole('button', { name: 'Unlike' })).getByText('10'),
    ).toBeOnTheScreen();

    await fireEvent.press(save);
    expect(screen.getByRole('button', { name: 'Unsave' })).toBeSelected();
    expect(within(screen.getByRole('button', { name: 'Unsave' })).getByText('4')).toBeOnTheScreen();
  });

  it('shows ingredients and steps in the recipe sheet', async () => {
    await renderRoutes(routes, '/recipe/r-gnocchi');
    await screen.findByText('Pork belly egg biscuit');
    await fireEvent.press(screen.getByRole('button', { name: 'Recipe' }));
    expect(await screen.findByText('Ingredients')).toBeOnTheScreen();
    expect(screen.getByText('Steps')).toBeOnTheScreen();
    expect(screen.getByText('skin-on pork belly')).toBeOnTheScreen();
    expect(screen.getByText('kosher salt')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Score and season the belly, dry it on a rack, roast until the skin puffs, then slice thick.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Play Step 1' })).toBeOnTheScreen();
  });

  it('scales ingredient amounts when servings change', async () => {
    await subscribeTo('c-ana');
    await renderRoutes(routes, '/recipe/r-cake');
    await screen.findByText('Tandoor lavash');
    await fireEvent.press(screen.getByRole('button', { name: 'Recipe' }));
    await screen.findByText('Ingredients');
    expect(screen.getByText('10')).toBeOnTheScreen();
    const more = screen.getByRole('button', { name: 'More servings' });
    for (let i = 0; i < 10; i += 1) await fireEvent.press(more);
    expect(screen.getByText('20')).toBeOnTheScreen();
    expect(screen.getByText('2 tsp')).toBeOnTheScreen();
  });

  it('stops at one serving and disables fewer servings', async () => {
    await subscribeTo('c-ana');
    await renderRoutes(routes, '/recipe/r-cake');
    await screen.findByText('Tandoor lavash');
    await fireEvent.press(screen.getByRole('button', { name: 'Recipe' }));
    await screen.findByText('Ingredients');
    const fewer = screen.getByRole('button', { name: 'Fewer servings' });
    for (let i = 0; i < 10; i += 1) await fireEvent.press(fewer);
    expect(screen.getByText('1')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Fewer servings' })).toBeDisabled();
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

  it('asks a non-subscriber to subscribe from the Recipe button on a paid recipe', async () => {
    await renderRoutes(routes, '/recipe/r-chicken');
    await screen.findByText('Crispy fried chicken cutlet');
    await fireEvent.press(screen.getByRole('button', { name: 'Recipe' }));
    expect(screen).toHavePathname('/subscribe/c-maria');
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
    expect(screen.getByRole('button', { name: 'Save' })).not.toBeSelected();
    await fireEvent.press(like);
    expect(screen.getByRole('button', { name: 'Unlike' })).toBeSelected();
  });

  it('reports fewer servings disabled at one serving', async () => {
    await subscribeTo('c-maria');
    await renderRoutes(routes, '/recipe/r-chicken');
    await screen.findByText('Crispy fried chicken cutlet');
    await fireEvent.press(screen.getByRole('button', { name: 'Recipe' }));
    await screen.findByText('Ingredients');
    const fewer = screen.getByRole('button', { name: 'Fewer servings' });
    for (let i = 0; i < 3; i += 1) await fireEvent.press(fewer);
    expect(screen.getByRole('button', { name: 'Fewer servings' })).toBeDisabled();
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

  it('labels every pressable in the recipe sheet', async () => {
    await renderRoutes(routes, '/recipe/r-gnocchi');
    await screen.findByText('Pork belly egg biscuit');
    await fireEvent.press(screen.getByRole('button', { name: 'Recipe' }));
    await screen.findByText('Ingredients');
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
      saves: 0,
      access: 'free',
    });
    await renderRoutes(routes, '/recipe/r-zero');
    await screen.findByText('Zero recipe');
    expect(within(screen.getByRole('button', { name: 'Like' })).getByText('0')).toBeOnTheScreen();
    expect(
      within(screen.getByRole('button', { name: 'Comments' })).getByText('0'),
    ).toBeOnTheScreen();
    expect(within(screen.getByRole('button', { name: 'Save' })).getByText('0')).toBeOnTheScreen();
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

describe('Your own recipe', () => {
  const asTheo = () => act(() => useMe.setState({ id: 'c-theo' }));

  it('shows the options button only to the recipe’s creator', async () => {
    await renderRoutes(routes, '/recipe/r-gnocchi');
    await screen.findByText('Pork belly egg biscuit');
    expect(screen.queryByRole('button', { name: 'Recipe options' })).toBeNull();
  });

  it('edits the title and description', async () => {
    await asTheo();
    await renderRoutes(routes, '/recipe/r-gnocchi');
    await screen.findByText('Pork belly egg biscuit');
    await fireEvent.press(screen.getByRole('button', { name: 'Recipe options' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Edit details' }));
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Breakfast biscuit');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Save' }).at(-1)!);
    expect(await screen.findByText('Breakfast biscuit')).toBeOnTheScreen();
    expect(SAMPLE_RECIPES.find((r) => r.id === 'r-gnocchi')?.title).toBe('Breakfast biscuit');
  });

  it('won’t save an empty title', async () => {
    await asTheo();
    await renderRoutes(routes, '/recipe/r-gnocchi');
    await screen.findByText('Pork belly egg biscuit');
    await fireEvent.press(screen.getByRole('button', { name: 'Recipe options' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Edit details' }));
    await fireEvent.changeText(screen.getByLabelText('Title'), '  ');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Save' }).at(-1)!);
    expect(screen.getByText('Add a title first')).toBeOnTheScreen();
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
    act(() => buttons.find((b) => b.text === 'Delete')?.onPress?.());
    await waitFor(() => expect(SAMPLE_RECIPES.some((r) => r.id === 'r-gnocchi')).toBe(false));
    alert.mockRestore();
  });
});
