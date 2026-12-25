/// <reference types="jest" />

import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ME, useMe } from '@/data';
import { SAMPLE_RECIPES } from '@/data/sample';

import { expectAccessiblePressables } from '../../../test/a11y';
import { useLayers } from '@/lib/recipe-layer';

import { renderRoutes, resetMe } from '../../../test/render';
import { SearchScreen } from './search-screen';

const routes = {
  search: SearchScreen,
  'creator/[id]': () => null,
  'recipe/[id]': () => null,
};

async function typeSearch(query: string) {
  const input = screen.getByPlaceholderText('Recipes, ingredients, creators');
  await fireEvent.changeText(input, query);
}

beforeEach(resetMe);

/** Everyone but you. */
const all = [...new Set(SAMPLE_RECIPES.map((r) => r.creator.id))].filter((id) => id !== ME.id);

describe('Search', () => {
  it('has who you don’t follow yet first', async () => {
    useMe.setState({ following: all.slice(0, 2) });
    await renderRoutes(routes, '/search');
    await screen.findByText('Creators');
    const shown = screen.getAllByRole('button', { name: /^Follow/ });
    expect(shown.map((b) => String(b.props.accessibilityLabel).split(' ')[0])).toEqual([
      ...all.slice(2).map(() => 'Follow'),
      ...['Following', 'Following'],
    ]);
  });

  it('is never empty, also when you follow everybody', async () => {
    useMe.setState({ following: all });
    await renderRoutes(routes, '/search');
    await screen.findByText('Creators');
    expect(screen.getAllByRole('button', { name: /^Following/ })).toHaveLength(all.length);
  });

  it('offers creators until you type, and one you follow stays in it', async () => {
    await renderRoutes(routes, '/search');
    expect(await screen.findByText('Creators')).toBeOnTheScreen();
    expectAccessiblePressables();
    await fireEvent.press(screen.getByRole('button', { name: 'Follow Ana bakes' }));
    expect(await screen.findByRole('button', { name: 'Following Ana bakes' })).toBeOnTheScreen();

    await typeSearch('onigiri');
    await waitFor(() => expect(screen.queryByText('Creators')).toBeNull());
  });

  it('finds a recipe by title', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('onigiri');

    expect(await screen.findByRole('link', { name: 'Open Salt onigiri' })).toBeOnTheScreen();
    expect(screen.getByText('Salt onigiri')).toBeOnTheScreen();
    expect(screen.getByText('Kenji Park')).toBeOnTheScreen();
    expect(screen.getByText('Recipes')).toBeOnTheScreen();
  });

  it('finds a creator by name', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('priya');

    expect(await screen.findByRole('link', { name: "Priya at home's page" })).toBeOnTheScreen();
    expect(screen.getByText('Priya at home')).toBeOnTheScreen();
    expect(screen.getByText('Creators')).toBeOnTheScreen();
    expect(screen.queryByText('Recipes')).toBeNull();
  });

  it('finds a recipe by an ingredient', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('starch');

    expect(
      await screen.findByRole('link', { name: 'Open Crispy fried chicken cutlet' }),
    ).toBeOnTheScreen();
  });

  it('quotes the query when nothing matches', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('salmonella');

    expect(await screen.findByText('Nothing for “salmonella”.')).toBeOnTheScreen();
  });

  it('opens a recipe result', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('biscuit');

    await fireEvent.press(await screen.findByRole('link', { name: 'Open Pork belly egg biscuit' }));

    await waitFor(() => expect(useLayers.getState().layers).toMatchObject([{ at: 'r-gnocchi' }]));
    useLayers.setState({ layers: [] });
  });

  it('opens a creator result', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('priya');

    await fireEvent.press(await screen.findByRole('link', { name: "Priya at home's page" }));

    expect(screen).toHavePathname('/creator/c-priya');
  });

  it('still searches while signed out', async () => {
    useMe.setState({ signedIn: false });
    await renderRoutes(routes, '/search');
    await typeSearch('onigiri');

    expect(await screen.findByRole('link', { name: 'Open Salt onigiri' })).toBeOnTheScreen();
  });
});

describe('Search accessibility', () => {
  it('labels every pressable in the empty state', async () => {
    await renderRoutes(routes, '/search');
    await screen.findByText('Creators');

    expectAccessiblePressables();
  });

  it('labels every pressable and result row with results', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('onigiri');
    await screen.findByRole('link', { name: 'Open Salt onigiri' });

    expectAccessiblePressables();
    expect(screen.getByRole('link', { name: 'Open Salt onigiri' })).toBeOnTheScreen();
  });

  it('labels creator result rows', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('priya');
    await screen.findByRole('link', { name: "Priya at home's page" });

    expectAccessiblePressables();
    expect(screen.getByRole('link', { name: "Priya at home's page" })).toBeOnTheScreen();
  });

  it('labels every pressable in the no-results state', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('salmonella');
    await screen.findByText('Nothing for “salmonella”.');

    expectAccessiblePressables();
  });
});

describe('Search edge cases', () => {
  it('matches case-insensitively and ignores surrounding spaces', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('  ONIGIRI  ');

    expect(await screen.findByRole('link', { name: 'Open Salt onigiri' })).toBeOnTheScreen();
  });

  it('shows a long recipe title in full', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('chicken');

    expect(
      await screen.findByRole('link', { name: 'Open Crispy fried chicken cutlet' }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Crispy fried chicken cutlet')).toBeOnTheScreen();
  });

  it('shows the creators again after clearing the query', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('onigiri');
    await screen.findByRole('link', { name: 'Open Salt onigiri' });

    await typeSearch('');

    expect(await screen.findByText('Creators')).toBeOnTheScreen();
  });

  it('quotes the exact text that found nothing', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('not a recipe at all');

    expect(await screen.findByText('Nothing for “not a recipe at all”.')).toBeOnTheScreen();
  });
});
