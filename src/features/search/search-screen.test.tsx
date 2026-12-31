/// <reference types="jest" />

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ME, useMe } from '@/data';
import { SAMPLE_RECIPES } from '@/data/sample';
import { source } from '@/data/source';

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
    const shown = await screen.findAllByRole('button', { name: /^Follow/ });
    expect(shown.map((b) => String(b.props.accessibilityLabel).split(' ')[0])).toEqual([
      ...all.slice(2).map(() => 'Follow'),
      ...['Following', 'Following'],
    ]);
  });

  it('is never empty, also when you follow everybody', async () => {
    useMe.setState({ following: all });
    await renderRoutes(routes, '/search');
    expect(await screen.findAllByRole('button', { name: /^Following/ })).toHaveLength(all.length);
  });

  it('offers creators until you type, and one you follow stays in it', async () => {
    await renderRoutes(routes, '/search');
    expect(await screen.findByText('Creators')).toBeOnTheScreen();
    expectAccessiblePressables();
    await fireEvent.press(await screen.findByRole('button', { name: 'Follow Ana bakes' }));
    expect(await screen.findByRole('button', { name: 'Following Ana bakes' })).toBeOnTheScreen();

    await typeSearch('onigiri');
    await waitFor(() => expect(screen.queryByText('Creators')).toBeNull());
  });

  it('finds a recipe by title', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('onigiri');

    expect(await screen.findByRole('link', { name: /^Open Salt onigiri,/ })).toBeOnTheScreen();
    expect(screen.getByText('Salt onigiri')).toBeOnTheScreen();
    expect(screen.getByText(/^Kenji Park · (Free|Paid)$/)).toBeOnTheScreen();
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
      await screen.findByRole('link', { name: /^Open Crispy fried chicken cutlet,/ }),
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

    await fireEvent.press(
      await screen.findByRole('link', { name: /^Open Pork belly egg biscuit,/ }),
    );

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

    expect(await screen.findByRole('link', { name: /^Open Salt onigiri,/ })).toBeOnTheScreen();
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
    await screen.findByRole('link', { name: /^Open Salt onigiri,/ });

    expectAccessiblePressables();
    expect(screen.getByRole('link', { name: /^Open Salt onigiri,/ })).toBeOnTheScreen();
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

describe('Search while it loads', () => {
  const loading = () => screen.queryByLabelText('Loading');
  const pass = (ms: number) =>
    act(async () => {
      await jest.advanceTimersByTimeAsync(ms);
    });

  it('has gray rows first, and keeps what’s there between letters', async () => {
    const search = jest.spyOn(source, 'search');
    await renderRoutes(routes, '/search');
    expect(loading()).toBeOnTheScreen();
    await screen.findByText('Creators');
    await pass(1000);
    expect(loading()).toBeNull();

    await typeSearch('o');
    expect(loading()).toBeOnTheScreen();
    await typeSearch('on');
    await typeSearch('oni');
    expect(await screen.findByText('Salt onigiri')).toBeOnTheScreen();
    expect(search.mock.calls.map(([words]) => words)).toEqual(['oni']);
    await typeSearch('onig');
    await pass(250);
    expect(screen.getByText('Salt onigiri')).toBeOnTheScreen();
    expect(loading()).toBeNull();
    // No "Nothing for" before that answer is in, and never of other words.
    await typeSearch('onigx');
    expect(screen.queryByText(/^Nothing for/)).toBeNull();
    expect(await screen.findByText('Nothing for “onigx”.')).toBeOnTheScreen();
    search.mockRestore();
  });

  it('says when it couldn’t, and tries again', async () => {
    const search = jest.spyOn(source, 'search').mockRejectedValueOnce(new Error('offline'));
    await renderRoutes(routes, '/search');
    await typeSearch('onigiri');
    await screen.findByText('Couldn’t search. Check your connection.');
    expect(screen.queryByText(/^Nothing for/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Salt onigiri')).toBeOnTheScreen();
    search.mockRestore();
  });
});

describe('Search edge cases', () => {
  it('matches case-insensitively and ignores surrounding spaces', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('  ONIGIRI  ');

    expect(await screen.findByRole('link', { name: /^Open Salt onigiri,/ })).toBeOnTheScreen();
  });

  it('shows a long recipe title in full', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('chicken');

    expect(
      await screen.findByRole('link', { name: /^Open Crispy fried chicken cutlet,/ }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Crispy fried chicken cutlet')).toBeOnTheScreen();
  });

  it('shows the creators again after clearing the query', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('onigiri');
    await screen.findByRole('link', { name: /^Open Salt onigiri,/ });

    await typeSearch('');

    expect(await screen.findByText('Creators')).toBeOnTheScreen();
  });

  it('quotes the exact text that found nothing', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('not a recipe at all');

    expect(await screen.findByText('Nothing for “not a recipe at all”.')).toBeOnTheScreen();
  });
});
