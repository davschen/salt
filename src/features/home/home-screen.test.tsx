/// <reference types="jest" />

import { act, fireEvent, screen, within, waitFor } from '@testing-library/react-native';

import { FINE, ME, useMe, type Recipe } from '@/data';
import { SAMPLE_RECIPES } from '@/data/sample';

import { expectAccessiblePressables } from '../../../test/a11y';
import { useLayers } from '@/lib/recipe-layer';

import { renderRoutes, resetMe } from '../../../test/render';
import { HomeScreen } from './home-screen';

// lucide ships an ESM build that this Jest setup does not transform; icons are not under test.
// Expo Router's test mocks replace Reanimated with a partial mock that lacks this hook; restore it.
jest.requireMock<{ useReducedMotion?: () => boolean }>('react-native-reanimated').useReducedMotion =
  () => true;

const routes = {
  index: HomeScreen,
  'recipe/[id]': () => null,
  'creator/[id]': () => null,
  welcome: () => null,
  search: () => null,
  gallery: () => null,
};

const originalCount = SAMPLE_RECIPES.length;

function addRecipe(overrides: Partial<Recipe> & Pick<Recipe, 'id' | 'title'>) {
  SAMPLE_RECIPES.push({
    ...SAMPLE_RECIPES[0],
    postedAt: new Date().toISOString(),
    pick: true,
    likes: 0,
    cookCount: 0,
    ...overrides,
  });
}

/** Strings a person can read, in the order they appear on the screen. */
function visibleText(node: unknown = screen.toJSON()): string[] {
  if (node == null) return [];
  if (typeof node === 'string') return [node];
  if (typeof node === 'number') return [String(node)];
  if (Array.isArray(node)) return node.flatMap((child) => visibleText(child));
  const children = (node as { children?: unknown[] }).children;
  return children ? children.flatMap((child) => visibleText(child)) : [];
}

function textIndex(needle: string) {
  return visibleText().findIndex((text) => text.includes(needle));
}

async function renderHome() {
  await renderRoutes(routes, '/');
  await screen.findByText('Salt picks');
}

beforeEach(resetMe);
afterEach(() => {
  useLayers.setState({ layers: [] });
  SAMPLE_RECIPES.splice(originalCount);
});

describe('Home functionality', () => {
  it('shows Salt picks before New on Salt, each with its own recipes', async () => {
    await renderHome();

    expect(screen.getByText('Salt picks')).toBeOnTheScreen();
    expect(screen.getByText('New on Salt')).toBeOnTheScreen();

    expect(textIndex('Salt picks')).toBeGreaterThanOrEqual(0);
    expect(textIndex('Pork belly egg biscuit')).toBeGreaterThan(textIndex('Salt picks'));
    expect(textIndex('Crispy fried chicken cutlet')).toBeGreaterThan(textIndex('Salt picks'));
    expect(textIndex('New on Salt')).toBeGreaterThan(textIndex('Crispy fried chicken cutlet'));
    expect(textIndex('Bitterleaf soup')).toBeGreaterThan(textIndex('New on Salt'));
    expect(textIndex('Salt onigiri')).toBeGreaterThan(textIndex('New on Salt'));
    expect(textIndex('No-water keema curry')).toBeGreaterThan(textIndex('New on Salt'));
    expect(textIndex('Tandoor lavash')).toBeGreaterThan(textIndex('New on Salt'));
  });

  it('marks paid and free recipes, and only picks as Pick', async () => {
    await renderHome();

    expect(screen.getAllByText('Paid')).toHaveLength(3);
    expect(screen.getAllByText('Free')).toHaveLength(4);
    expect(screen.getAllByText('Pick')).toHaveLength(2);
  });

  it('likes a recipe, updates the count and the selected state', async () => {
    await renderHome();

    const like = screen.getAllByRole('button', { name: 'Like' })[0];
    expect(like).not.toBeSelected();
    expect(within(like).getByText('9')).toBeOnTheScreen();

    await fireEvent.press(like);

    const unlike = screen.getAllByRole('button', { name: 'Unlike' })[0];
    expect(unlike).toBeSelected();
    expect(within(unlike).getByText('10')).toBeOnTheScreen();
    expect(useMe.getState().liked).toContain('r-gnocchi');
  });

  it('adds a recipe to the calendar (in Anytime) and marks it selected', async () => {
    await renderHome();

    const add = screen.getAllByRole('button', { name: 'Add to calendar' })[0];
    expect(add).not.toBeSelected();

    await fireEvent.press(add);

    expect(screen.getAllByRole('button', { name: 'On your calendar' })[0]).toBeSelected();
    expect(useMe.getState().calendar).toEqual([
      expect.objectContaining({ recipeId: 'r-gnocchi', day: null, meal: 'dinner' }),
    ]);
  });

  it('won’t add a paid recipe without a subscription, and says why', async () => {
    await renderHome();
    const locked = screen.getAllByRole('button', { name: 'Add to calendar (subscribers only)' })[0];
    expect(locked).toBeDisabled();
    await fireEvent.press(locked);
    expect(useMe.getState().calendar).toEqual([]);
  });

  it('follows a creator, showing Following, and unfollows again', async () => {
    await renderHome();

    const follow = screen.getAllByRole('button', { name: 'Follow' })[0];
    await fireEvent.press(follow);

    const following = screen.getByRole('button', { name: 'Following' });
    expect(following).toBeOnTheScreen();
    expect(useMe.getState().following).toContain('c-theo');

    await fireEvent.press(following);
    expect(screen.getAllByRole('button', { name: 'Follow' })).toHaveLength(7);
  });

  it('hides Follow on your own recipes', async () => {
    addRecipe({ id: 'r-mine', title: 'My own recipe', creator: ME });
    await renderHome();

    expect(screen.getByText('My own recipe')).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: 'Like' })).toHaveLength(7);
    expect(screen.getAllByRole('button', { name: 'Follow' })).toHaveLength(6);
  });

  it('opens the recipe from its media', async () => {
    await renderHome();

    await fireEvent.press(screen.getByRole('link', { name: 'Open Pork belly egg biscuit' }));
    await waitFor(() => expect(useLayers.getState().layers).toMatchObject([{ at: 'r-gnocchi' }]));
  });

  it('opens the recipe when the title is tapped', async () => {
    await renderHome();

    await fireEvent.press(screen.getByRole('button', { name: 'Pork belly egg biscuit' }));
    await waitFor(() => expect(useLayers.getState().layers).toMatchObject([{ at: 'r-gnocchi' }]));
  });

  it('opens the creator page from the creator row', async () => {
    await renderHome();

    await fireEvent.press(screen.getByRole('link', { name: /Theo cooks/ }));
    expect(screen).toHavePathname('/creator/c-theo');
  });

  it('opens the cooked-it sheet with photos first', async () => {
    await renderHome();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Who cooked it' })[1]);

    expect((await screen.findAllByText('5 cooked it')).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Photos first.', { exact: false })).toBeOnTheScreen();
    expect(await screen.findByText('Sam Patel')).toBeOnTheScreen();

    expect(textIndex('Sam Patel')).toBeLessThan(textIndex('Lena Brandt'));
    expect(textIndex('Ana Ruiz')).toBeLessThan(textIndex('Lena Brandt'));
    expect(textIndex('Lena Brandt')).toBeLessThan(textIndex('Marco Silva'));
  });

  it('says Be the first to cook it, and No one yet, when nothing was cooked', async () => {
    await renderHome();

    expect(screen.getAllByText('Be the first to cook it')).toHaveLength(2);

    await fireEvent.press(screen.getAllByRole('button', { name: 'Who cooked it' })[4]);
    expect(await screen.findByText('No one yet')).toBeOnTheScreen();
  });

  it('toggles the volume button label for every card', async () => {
    await renderHome();

    expect(screen.getAllByRole('button', { name: 'Turn sound on' })).toHaveLength(7);
    await fireEvent.press(screen.getAllByRole('button', { name: 'Turn sound on' })[0]);
    expect(screen.getAllByRole('button', { name: 'Turn sound off' })).toHaveLength(7);
  });

  it('opens the gallery from the end block and from its button', async () => {
    await renderHome();

    expect(screen.getByText('Make the next one')).toBeOnTheScreen();

    const newRecipe = screen.getAllByRole('button', { name: 'New recipe' });
    expect(newRecipe).toHaveLength(2);
    await fireEvent.press(newRecipe[1]);
    // A hop to Home, then a one-page slide to the gallery.
    await waitFor(() => expect(screen).toHavePathname('/gallery'));
  });

  it('gets more recipes as you near the end, and ends only after the last', async () => {
    for (let i = 0; i < 30; i++) addRecipe({ id: `more-${i}`, title: `More ${i}`, pick: false });
    await renderRoutes(routes);
    const head = await screen.findByText('Salt picks');
    expect(screen.queryByText('Make the next one')).toBeNull();
    await fireEvent(head, 'endReached');
    expect(await screen.findByText('Make the next one')).toBeOnTheScreen();
  });

  it('opens the gallery from the Make the next one block', async () => {
    await renderHome();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Make the next one: start a new recipe' }),
    );
    // A hop to Home, then a one-page slide to the gallery.
    await waitFor(() => expect(screen).toHavePathname('/gallery'));
  });

  it('opens search from the top bar', async () => {
    await renderHome();

    await fireEvent.press(screen.getByRole('button', { name: 'Search' }));
    expect(screen).toHavePathname('/search');
  });

  it('sends a signed-out person to sign in when they like', async () => {
    useMe.setState({ signedIn: false });
    await renderHome();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Like' })[0]);
    expect(screen).toHavePathname('/welcome');
  });
});

describe('Home accessibility', () => {
  it('labels every pressable on the signed-in feed', async () => {
    await renderHome();
    expectAccessiblePressables();
  });

  it('labels every pressable when signed out', async () => {
    useMe.setState({ signedIn: false });
    await renderHome();
    expectAccessiblePressables();
  });

  it('exposes the main controls with roles and names', async () => {
    await renderHome();

    expect(screen.getByRole('button', { name: 'Search' })).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: 'New recipe' })).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Open Pork belly egg biscuit' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: /Theo cooks/ })).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: 'Like' })[0]).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: 'Add to calendar' })[0]).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: 'Who cooked it' })[0]).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: 'Turn sound on' })[0]).toBeOnTheScreen();
  });

  it('reports like and on-calendar as selected toggles', async () => {
    useMe.setState({
      liked: ['r-gnocchi'],
      calendar: [{ id: 'e1', recipeId: 'r-gnocchi', day: null, meal: 'dinner', createdAt: '' }],
    });
    await renderHome();

    expect(screen.getAllByRole('button', { name: 'Unlike' })[0]).toBeSelected();
    expect(screen.getAllByRole('button', { name: 'On your calendar' })[0]).toBeSelected();
  });

  it('labels every pressable while the cooked-it sheet is open', async () => {
    await renderHome();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Who cooked it' })[1]);
    await screen.findAllByText('5 cooked it');

    expectAccessiblePressables();
  });
});

describe('Home edge cases', () => {
  it('shows long recipe titles and creator names', async () => {
    const longTitle =
      'A deliberately long recipe title with roasted squash, brown butter and far too many words';
    const longName = 'A creator whose name is longer than the row really wants to show';
    addRecipe({
      id: 'r-long',
      title: longTitle,
      creator: { ...ME, id: 'c-long', name: longName },
    });

    await renderHome();

    expect(screen.getByText(longTitle)).toBeOnTheScreen();
    expect(screen.getByText(longName)).toBeOnTheScreen();
  });

  it('shows a zero like count and the first-to-cook copy for zero cooks', async () => {
    addRecipe({
      id: 'r-zero',
      title: 'Zero likes recipe',
      creator: { ...ME, id: 'c-zero', name: 'Zero creator' },
    });

    await renderHome();

    const like = screen.getAllByRole('button', { name: 'Like' })[0];
    expect(within(like).getByText('0')).toBeOnTheScreen();
    expect(screen.getAllByText('Be the first to cook it')).toHaveLength(2);
  });

  it('uses the right cooked-it copy for one and for many cooks', async () => {
    await renderHome();

    expect(screen.getByText('1 cooked it')).toBeOnTheScreen();
    expect(screen.getByText('5 cooked it')).toBeOnTheScreen();
  });
});

describe('A recipe still uploading', () => {
  const { usePendingUploads } = require('@/data') as typeof import('@/data');
  const { SAMPLE_RECIPES } = require('@/data/sample') as typeof import('@/data/sample');
  const recipe = SAMPLE_RECIPES.find((r) => r.id === 'r-gnocchi')!;
  const show = (byRecipe: Record<string, object>, jumpTo: string | null = null) =>
    act(async () => usePendingUploads.setState({ byRecipe: byRecipe as never, jumpTo }));
  afterEach(() => show({}));

  it('shows its preview with Uploading… and the percent, and Try again when it failed', async () => {
    const retry = jest.fn();
    await show({ 'r-gnocchi': { recipe, progress: 0.42, failed: false, line: FINE, retry } });
    await renderRoutes(routes, '/');
    expect(await screen.findByText('Uploading…')).toBeOnTheScreen();
    expect(screen.getByText('42%')).toBeOnTheScreen();
    expect(screen.queryByRole('link', { name: 'Open Pork belly egg biscuit' })).toBeNull();

    await show({ 'r-gnocchi': { recipe, progress: 0.42, failed: true, line: FINE, retry } });
    expect(await screen.findByText('Upload failed')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalled();
    expectAccessiblePressables();
  });

  it('says when the connection is too weak, with Try again, and that Salt is full without', async () => {
    const retry = jest.fn();
    const post = { recipe, progress: 0.42, failed: true, retry };
    await show({ 'r-gnocchi': { ...post, line: { ...FINE, is: 'stopped' } } });
    await renderRoutes(routes, '/');
    expect(await screen.findByText(/^Your connection is too weak right now/)).toBeOnTheScreen();
    expect(screen.queryByText('Upload failed')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
    await screen.unmount();
    await show({ 'r-gnocchi': { ...post, line: { ...FINE, is: 'full' } } });
    await renderRoutes(routes, '/');
    expect(await screen.findByText(/^Salt can’t take new videos/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('leads New on Salt before the server has it', async () => {
    const mine = { ...recipe, id: 'posting-1', title: 'Lemon soup' };
    await show({
      'posting-1': { recipe: mine, progress: 0, failed: false, line: FINE, retry: () => {} },
    });
    await renderRoutes(routes, '/');
    expect(await screen.findByText('Lemon soup')).toBeOnTheScreen();
  });
});
