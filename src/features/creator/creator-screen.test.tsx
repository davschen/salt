/// <reference types="jest" />

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { useMe } from '@/data';

import { expectAccessiblePressables } from '../../../test/a11y';
import { useLayers } from '@/lib/recipe-layer';

import { renderRoutes, resetMe } from '../../../test/render';
import { CreatorScreen } from './creator-screen';

const routes = {
  'creator/[id]': CreatorScreen,
  'recipe/[id]': () => null,
  'subscribe/[id]': () => null,
  welcome: () => null,
};

beforeEach(resetMe);

describe('Creator page', () => {
  it('shows the creator name, bio and counts', async () => {
    await renderRoutes(routes, '/creator/c-maria');

    expect(await screen.findByText("Maria's kitchen")).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Weeknight dinners with restaurant tricks. Ex line cook, now home in Oakland.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText('1 recipe · 41 subscribers')).toBeOnTheScreen();
  });

  it('counts recipes in the plural and shows paid and free badges', async () => {
    await renderRoutes(routes, '/creator/c-kenji');

    expect(await screen.findByText('Kenji Park')).toBeOnTheScreen();
    expect(screen.getByText('2 recipes · 63 subscribers')).toBeOnTheScreen();
    expect(screen.getByText('Free')).toBeOnTheScreen();
    expect(screen.getByText('Paid')).toBeOnTheScreen();
  });

  it('opens a recipe from the grid', async () => {
    await renderRoutes(routes, '/creator/c-maria');

    const tile = await screen.findByRole('button', {
      name: /^Crispy fried chicken cutlet, (Free|Paid)$/,
    });
    expect(screen.getByText('Paid')).toBeOnTheScreen();

    await fireEvent.press(tile);
    await waitFor(() => expect(useLayers.getState().layers).toMatchObject([{ at: 'r-chicken' }]));
    useLayers.setState({ layers: [] });
  });

  it('shows a Substack-linked fan their membership and when it ends', async () => {
    await act(() => useMe.setState({ linked: { 'c-maria': '2999-03-21T12:00:00Z' } }));
    await renderRoutes(routes, '/creator/c-maria');
    expect(await screen.findByRole('button', { name: 'Member via Substack' })).toBeOnTheScreen();
    expect(screen.getByText('Free on Salt until Mar 21, 2999')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Subscribe ·/ })).toBeNull();
  });

  it('toggles follow and unfollow', async () => {
    await renderRoutes(routes, '/creator/c-maria');

    await fireEvent.press(await screen.findByRole('button', { name: 'Follow' }));
    expect(await screen.findByRole('button', { name: 'Following' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Following' }));
    expect(await screen.findByRole('button', { name: 'Follow' })).toBeOnTheScreen();
  });

  it('opens sign-in instead of following when signed out', async () => {
    useMe.setState({ signedIn: false });
    await renderRoutes(routes, '/creator/c-maria');

    await fireEvent.press(await screen.findByRole('button', { name: 'Follow' }));

    expect(screen).toHavePathname('/welcome');
    expect(useMe.getState().following).toEqual([]);
  });

  it('offers Subscribe when the creator has a paid recipe', async () => {
    await renderRoutes(routes, '/creator/c-maria');

    const subscribe = await screen.findByRole('button', { name: 'Subscribe · $5/month' });
    await fireEvent.press(subscribe);

    expect(screen).toHavePathname('/subscribe/c-maria');
  });

  it('hides Subscribe when the creator only has free recipes', async () => {
    await renderRoutes(routes, '/creator/c-theo');

    expect(await screen.findByText('Theo cooks')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Follow' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Subscribe ·/ })).toBeNull();
  });

  it('shows only Subscribed once subscribed', async () => {
    useMe.setState({ subscriptions: ['c-maria'], following: ['c-maria'] });
    await renderRoutes(routes, '/creator/c-maria');

    const subscribed = await screen.findByRole('button', { name: 'Subscribed' });
    expect(screen.queryByRole('button', { name: 'Follow' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Subscribe ·/ })).toBeNull();

    await fireEvent.press(subscribed);
    expect(screen).toHavePathname('/subscribe/c-maria');
  });

  it('shows no actions on your own page', async () => {
    await renderRoutes(routes, '/creator/c-you');

    expect(await screen.findByText('0 recipes · 0 subscribers')).toBeOnTheScreen();
    expect(screen.getByText('No recipes yet.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Follow' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Subscribe ·/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Subscribed' })).toBeNull();
  });
});

describe('Creator page accessibility', () => {
  it('labels every pressable with actions', async () => {
    await renderRoutes(routes, '/creator/c-maria');
    await screen.findByText("Maria's kitchen");

    expectAccessiblePressables();
    expect(screen.getByRole('button', { name: 'Follow' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Subscribe · $5/month' })).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: /^Crispy fried chicken cutlet, (Free|Paid)$/ }),
    ).toBeOnTheScreen();
  });

  it('labels every pressable once followed and subscribed', async () => {
    await renderRoutes(routes, '/creator/c-maria');
    await screen.findByText("Maria's kitchen");

    await act(() => useMe.setState({ following: ['c-maria'], subscriptions: ['c-maria'] }));
    await screen.findByRole('button', { name: 'Subscribed' });

    expectAccessiblePressables();
  });

  it('labels every pressable on your own page', async () => {
    await renderRoutes(routes, '/creator/c-you');
    await screen.findByText('0 recipes · 0 subscribers');

    expectAccessiblePressables();
  });

  it('reports the Follow toggle as selected when following', async () => {
    // the label change instead of an on/off state.
    await renderRoutes(routes, '/creator/c-maria');

    await fireEvent.press(await screen.findByRole('button', { name: 'Follow' }));
    expect(await screen.findByRole('button', { name: 'Following' })).toBeSelected();
  });
});

describe('Creator page edge cases', () => {
  it('shows the singular recipe count for one recipe', async () => {
    await renderRoutes(routes, '/creator/c-maria');

    expect(await screen.findByText('1 recipe · 41 subscribers')).toBeOnTheScreen();
    expect(screen.queryByText('1 recipes · 41 subscribers')).toBeNull();
  });

  it('shows zero recipes and subscribers without actions', async () => {
    await renderRoutes(routes, '/creator/c-you');

    expect(await screen.findByText('0 recipes · 0 subscribers')).toBeOnTheScreen();
    expect(screen.getByText('No recipes yet.')).toBeOnTheScreen();
  });

  it('shows a long bio in full', async () => {
    await renderRoutes(routes, '/creator/c-maria');

    expect(
      await screen.findByText(
        'Weeknight dinners with restaurant tricks. Ex line cook, now home in Oakland.',
      ),
    ).toBeOnTheScreen();
  });
});
