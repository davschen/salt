/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';

import { ME, useMe, type Recipe } from '@/data';
import { SAMPLE_RECIPES } from '@/data/sample';
import { setAppearance } from '@/lib/appearance';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { ProfileScreen } from './profile-screen';

// lucide ships ESM with the React Native export condition, which Jest cannot require here.
jest.mock('lucide-react-native', () => ({ Plus: () => null }));

const baseRecipe = SAMPLE_RECIPES[0];

const routes = {
  index: ProfileScreen,
  create: () => null,
  'sign-in': () => null,
  'recipe/[id]': () => null,
  'subscribe/[id]': () => null,
  'creator/[id]': () => null,
};

/** Adds a recipe to the sample list for this test and returns a cleanup that removes it again. */
function addRecipe(overrides: Partial<Recipe> & Pick<Recipe, 'id' | 'title'>) {
  const recipe: Recipe = { ...baseRecipe, ...overrides };
  SAMPLE_RECIPES.unshift(recipe);
  return () => {
    const index = SAMPLE_RECIPES.findIndex((r) => r.id === recipe.id);
    if (index !== -1) SAMPLE_RECIPES.splice(index, 1);
  };
}

beforeEach(async () => {
  resetMe();
  await act(() => {
    setAppearance('system');
  });
});

describe('Profile functionality', () => {
  it('shows Sign in when signed out and opens the sign-in screen', async () => {
    useMe.setState({ signedIn: false });
    await renderRoutes(routes);
    expect(await screen.findByText('Profile')).toBeOnTheScreen();
    const signIn = screen.getByRole('button', { name: 'Sign in' });
    expect(signIn).toBeOnTheScreen();
    await fireEvent.press(signIn);
    expect(screen).toHavePathname('/sign-in');
  });

  it('shows your name and the My recipes empty state, and New recipe opens /create', async () => {
    await renderRoutes(routes);
    expect(await screen.findByText('Nothing posted yet.')).toBeOnTheScreen();
    expect(screen.getByText('You')).toBeOnTheScreen();
    expect(screen.getByText('My recipes')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'New recipe' }));
    expect(screen).toHavePathname('/create');
  });

  it('hides Earnings when you have no paid recipe', async () => {
    const cleanup = addRecipe({
      id: 'r-free-profile',
      title: 'A free recipe of mine',
      creator: ME,
      access: 'free',
    });

    try {
      await renderRoutes(routes);
      expect(await screen.findByText('A free recipe of mine')).toBeOnTheScreen();
      expect(screen.queryByText('Earnings')).toBeNull();
    } finally {
      cleanup();
    }
  });

  it('shows Earnings after you publish a paid recipe', async () => {
    const cleanup = addRecipe({
      id: 'r-paid-profile',
      title: 'A paid recipe of mine',
      creator: ME,
      access: 'paid',
    });

    try {
      await renderRoutes(routes);
      expect(await screen.findByText('Earnings')).toBeOnTheScreen();
      expect(screen.getByText('Subscribers')).toBeOnTheScreen();
      expect(screen.getByText('This month')).toBeOnTheScreen();
      expect(screen.getByText('0')).toBeOnTheScreen();
      expect(screen.getByText('$0.00')).toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Set up payouts' }));
      expect(await screen.findByText('Payouts are set up.')).toBeOnTheScreen();
    } finally {
      cleanup();
    }
  });

  it('lists subscriptions and Manage opens the subscribe screen for that creator', async () => {
    useMe.setState({ subscriptions: ['c-maria'] });
    await renderRoutes(routes);
    expect(await screen.findByText("Maria's kitchen")).toBeOnTheScreen();
    expect(screen.getByText('$5/month')).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: "Maria's kitchen's page" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Manage' }));
    expect(screen).toHavePathname('/subscribe/c-maria');
  });

  it('reports the Appearance radios as checked and switches between them', async () => {
    await renderRoutes(routes);
    expect(await screen.findByRole('radio', { name: 'System' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Light' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Dark' })).not.toBeChecked();

    await fireEvent.press(screen.getByRole('radio', { name: 'Light' }));
    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'System' })).not.toBeChecked();

    await fireEvent.press(screen.getByRole('radio', { name: 'Dark' }));
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Light' })).not.toBeChecked();
  });

  it('signs out from the Sign out button', async () => {
    await renderRoutes(routes);
    await fireEvent.press(await screen.findByRole('button', { name: 'Sign out' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Tap again to sign out' }));
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeOnTheScreen();
    expect(useMe.getState().signedIn).toBe(false);
  });
});

describe('Profile accessibility', () => {
  it('labels every pressable when signed out', async () => {
    useMe.setState({ signedIn: false });
    await renderRoutes(routes);
    await screen.findByRole('button', { name: 'Sign in' });
    expectAccessiblePressables();
  });

  it('labels every pressable when signed in with no recipes or subscriptions', async () => {
    await renderRoutes(routes);
    await screen.findByText('Nothing posted yet.');
    expectAccessiblePressables();
  });

  it('labels every pressable with a paid recipe and a subscription', async () => {
    const cleanup = addRecipe({
      id: 'r-a11y-profile',
      title: 'A paid recipe for accessibility',
      creator: ME,
      access: 'paid',
    });
    useMe.setState({ subscriptions: ['c-maria'] });

    try {
      await renderRoutes(routes);
      await screen.findByText('Earnings');
      await screen.findByRole('button', { name: 'Manage' });
      expectAccessiblePressables();
      expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
      expect(screen.getByRole('link', { name: "Maria's kitchen's page" })).toBeOnTheScreen();
    } finally {
      cleanup();
    }
  });
});

describe('Profile edge cases', () => {
  it('shows long names and recipe titles in full', async () => {
    const name = 'Alexandria Montgomery-Featherstonehaugh';
    const title =
      'A very long slow-roasted tomato and garlic pasta with basil and a mountain of parmesan';
    const cleanup = addRecipe({
      id: 'r-long-profile',
      title,
      creator: ME,
      access: 'paid',
    });

    try {
      useMe.setState({ name });
      await renderRoutes(routes);
      expect(await screen.findByText(name)).toBeOnTheScreen();
      expect(await screen.findByText(title)).toBeOnTheScreen();
    } finally {
      cleanup();
    }
  });

  it('shows zero subscribers and zero earnings for a new paid recipe', async () => {
    const cleanup = addRecipe({
      id: 'r-zero-profile',
      title: 'My first paid recipe',
      creator: ME,
      access: 'paid',
    });

    try {
      await renderRoutes(routes);
      expect(await screen.findByText('Earnings')).toBeOnTheScreen();
      expect(screen.getByText('0')).toBeOnTheScreen();
      expect(screen.getByText('$0.00')).toBeOnTheScreen();
    } finally {
      cleanup();
    }
  });
});
