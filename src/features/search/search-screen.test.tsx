/// <reference types="jest" />

import { fireEvent, screen } from '@testing-library/react-native';

import { useMe } from '@/data';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { SearchScreen } from './search-screen';

jest.mock('lucide-react-native', () => ({
  ArrowLeft: () => null,
  Search: () => null,
}));

const routes = {
  search: SearchScreen,
  'creator/[id]': () => null,
  'recipe/[id]': () => null,
};

const hint = 'Try “chicken”, “miso” or “Priya”.';

async function typeSearch(query: string) {
  const input = screen.getByPlaceholderText('Recipes, ingredients, creators');
  await fireEvent.changeText(input, query);
}

beforeEach(resetMe);

describe('Search', () => {
  it('shows a hint when the field is empty', async () => {
    await renderRoutes(routes, '/search');

    expect(await screen.findByText(hint)).toBeOnTheScreen();
  });

  it('finds a recipe by title', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('miso');

    expect(await screen.findByRole('link', { name: 'Open Miso glazed salmon' })).toBeOnTheScreen();
    expect(screen.getByText('Miso glazed salmon')).toBeOnTheScreen();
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
    await typeSearch('thyme');

    expect(
      await screen.findByRole('link', { name: 'Open Crispy garlic chicken' }),
    ).toBeOnTheScreen();
  });

  it('quotes the query when nothing matches', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('salmonella');

    expect(await screen.findByText('Nothing for “salmonella”.')).toBeOnTheScreen();
  });

  it('opens a recipe result', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('gnocchi');

    await fireEvent.press(await screen.findByRole('link', { name: 'Open Brown butter gnocchi' }));

    expect(screen).toHavePathname('/recipe/r-gnocchi');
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
    await typeSearch('miso');

    expect(await screen.findByRole('link', { name: 'Open Miso glazed salmon' })).toBeOnTheScreen();
  });
});

describe('Search accessibility', () => {
  it('labels every pressable in the empty state', async () => {
    await renderRoutes(routes, '/search');
    await screen.findByText(hint);

    expectAccessiblePressables();
    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
  });

  it('labels every pressable and result row with results', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('miso');
    await screen.findByRole('link', { name: 'Open Miso glazed salmon' });

    expectAccessiblePressables();
    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Open Miso glazed salmon' })).toBeOnTheScreen();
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
    await typeSearch('  MISO  ');

    expect(await screen.findByRole('link', { name: 'Open Miso glazed salmon' })).toBeOnTheScreen();
  });

  it('shows a long recipe title in full', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('chicken');

    expect(
      await screen.findByRole('link', { name: 'Open Crispy garlic chicken' }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Crispy garlic chicken')).toBeOnTheScreen();
  });

  it('shows the hint again after clearing the query', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('miso');
    await screen.findByRole('link', { name: 'Open Miso glazed salmon' });

    await typeSearch('');

    expect(await screen.findByText(hint)).toBeOnTheScreen();
  });

  it('quotes the exact text that found nothing', async () => {
    await renderRoutes(routes, '/search');
    await typeSearch('not a recipe at all');

    expect(await screen.findByText('Nothing for “not a recipe at all”.')).toBeOnTheScreen();
  });
});
