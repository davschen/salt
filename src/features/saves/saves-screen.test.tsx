/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';

import { useMe, type Recipe } from '@/data';
import { SAMPLE_RECIPES } from '@/data/sample';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { SavesScreen } from './saves-screen';

const baseRecipe = SAMPLE_RECIPES[0];

/** Adds a recipe to the sample list for this test and returns a cleanup that removes it again. */
function addRecipe(overrides: Partial<Recipe> & Pick<Recipe, 'id' | 'title'>) {
  const recipe: Recipe = { ...baseRecipe, ...overrides };
  SAMPLE_RECIPES.unshift(recipe);
  return () => {
    const index = SAMPLE_RECIPES.findIndex((r) => r.id === recipe.id);
    if (index !== -1) SAMPLE_RECIPES.splice(index, 1);
  };
}

beforeEach(resetMe);

describe('Saves functionality', () => {
  it('shows the empty state with a way back to recipes', async () => {
    await renderRoutes({ index: SavesScreen });
    expect(await screen.findByText('Keep recipes for later')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Find recipes' })).toBeOnTheScreen();
  });

  it('lists saved recipes as labelled buttons that open the recipe', async () => {
    useMe.setState({ saved: ['r-gnocchi'] });
    await renderRoutes({ index: SavesScreen, 'recipe/[id]': () => null });
    const tile = await screen.findByRole('button', { name: 'Pork belly egg biscuit' });
    expect(screen.getByText('1 recipe')).toBeOnTheScreen();
    await fireEvent.press(tile);
    expect(screen).toHavePathname('/recipe/r-gnocchi');
  });

  it('shows a plural count for several saves', async () => {
    useMe.setState({ saved: ['r-gnocchi', 'r-cake', 'r-chicken'] });
    await renderRoutes({ index: SavesScreen });
    expect(await screen.findByText('3 recipes')).toBeOnTheScreen();
  });

  it('keeps saved recipes in the order they were saved', async () => {
    useMe.setState({ saved: ['r-cake', 'r-gnocchi', 'r-chicken'] });
    await renderRoutes({ index: SavesScreen });
    await screen.findByRole('button', { name: 'Tandoor lavash' });
    const tiles = screen
      .getAllByRole('button')
      .filter((t) => t.props.accessibilityLabel !== 'New collection');
    expect(tiles.map((tile) => tile.props.accessibilityLabel)).toEqual([
      'Tandoor lavash',
      'Pork belly egg biscuit',
      'Crispy fried chicken cutlet',
    ]);
  });
});

describe('Saves accessibility', () => {
  it('labels every pressable, empty and filled', async () => {
    await renderRoutes({ index: SavesScreen });
    await screen.findByText('Keep recipes for later');
    expectAccessiblePressables();
    await act(() => useMe.setState({ saved: ['r-gnocchi', 'r-cake'] }));
    await screen.findByRole('button', { name: 'Tandoor lavash' });
    expectAccessiblePressables();
  });

  it('gives every saved tile a button role and a recipe name', async () => {
    useMe.setState({ saved: ['r-gnocchi', 'r-cake'] });
    await renderRoutes({ index: SavesScreen });
    expect(await screen.findByRole('button', { name: 'Pork belly egg biscuit' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Tandoor lavash' })).toBeOnTheScreen();
  });
});

describe('Saves edge cases', () => {
  it('says 0 recipes when nothing is saved', async () => {
    await renderRoutes({ index: SavesScreen });
    expect(await screen.findByText('0 recipes')).toBeOnTheScreen();
  });

  it('uses the singular for one save and the plural for two', async () => {
    useMe.setState({ saved: ['r-gnocchi'] });
    await renderRoutes({ index: SavesScreen });
    expect(await screen.findByText('1 recipe')).toBeOnTheScreen();

    await act(() => useMe.setState({ saved: ['r-gnocchi', 'r-cake'] }));
    expect(await screen.findByText('2 recipes')).toBeOnTheScreen();
  });

  it('names a long-titled thumbnail by its full title for screen readers', async () => {
    const title =
      'A very long slow-roasted tomato and garlic pasta with basil and a mountain of parmesan';
    const creatorName = 'The exceptionally long-named kitchen of Alexandria Montgomery';
    const cleanup = addRecipe({
      id: 'r-long-save',
      title,
      creator: { ...baseRecipe.creator, id: 'c-long', name: creatorName },
    });

    try {
      useMe.setState({ saved: ['r-long-save'] });
      await renderRoutes({ index: SavesScreen });
      // The All grid shows thumbnails only; the title is the tile's accessible name.
      expect(await screen.findByRole('button', { name: title })).toBeOnTheScreen();
      expect(screen.queryByText(title)).toBeNull();
      expect(screen.queryByText(creatorName)).toBeNull();
    } finally {
      cleanup();
    }
  });
});

describe('Collection cards', () => {
  it('shows each collection as a card with its name and count, and opens it', async () => {
    await act(async () =>
      useMe.setState({
        saved: ['r-cake', 'r-gnocchi'],
        folders: [{ id: 'f1', name: 'Weekend', recipes: ['r-cake', 'r-gnocchi'] }],
      }),
    );
    await renderRoutes({ index: SavesScreen, 'saves/[id]': () => null, 'recipe/[id]': () => null });
    const card = await screen.findByRole('button', { name: 'Weekend, 2 recipes' });
    expect(screen.getByRole('button', { name: 'New collection' })).toBeOnTheScreen();
    expectAccessiblePressables();
    await fireEvent.press(card);
    expect(screen).toHavePathname('/saves/f1');
  });
});
