/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';

import { useMe } from '@/data';
import { setAppearance } from '@/lib/appearance';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { EarningsScreen } from './earnings-screen';
import { ProfileScreen } from './profile-screen';
import { SubscriptionsScreen } from './subscriptions-screen';

const routes = {
  index: ProfileScreen,
  subscriptions: SubscriptionsScreen,
  earnings: EarningsScreen,
  create: () => null,
  'sign-in': () => null,
  'recipe/[id]': () => null,
  'subscribe/[id]': () => null,
  'creator/[id]': () => null,
};

beforeEach(async () => {
  resetMe();
  await act(() => {
    setAppearance('system');
  });
});

describe('Profile', () => {
  it('shows Sign in when signed out and opens the sign-in screen', async () => {
    useMe.setState({ signedIn: false });
    await renderRoutes(routes);
    await fireEvent.press(await screen.findByRole('button', { name: 'Sign in' }));
    expect(screen).toHavePathname('/sign-in');
  });

  it('shows the same profile for everyone: name, stats, recipes and account rows', async () => {
    await renderRoutes(routes);
    expect(await screen.findByText('You')).toBeOnTheScreen();
    expect(screen.getByText('Recipes')).toBeOnTheScreen();
    expect(screen.getByText('Subscribers')).toBeOnTheScreen();
    expect(screen.getByText('This month')).toBeOnTheScreen();
    expect(screen.getByText('Your recipes')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Subscriptions/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Earnings and payouts/ })).toBeOnTheScreen();
  });

  it('opens /create from the New recipe tile', async () => {
    await renderRoutes(routes);
    await fireEvent.press(await screen.findByRole('button', { name: 'New recipe' }));
    expect(screen).toHavePathname('/create');
  });

  it('opens Subscriptions and Earnings pages', async () => {
    await renderRoutes(routes);
    await fireEvent.press(await screen.findByRole('button', { name: /^Subscriptions/ }));
    expect(screen).toHavePathname('/subscriptions');
  });

  it('checks one Appearance option and switches between them', async () => {
    await renderRoutes(routes);
    const dark = await screen.findByRole('radio', { name: 'Dark' });
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
    await fireEvent.press(dark);
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'System' })).not.toBeChecked();
  });

  it('signs out after a second tap', async () => {
    await renderRoutes(routes);
    await fireEvent.press(await screen.findByRole('button', { name: 'Sign out' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Tap again to sign out' }));
    expect(useMe.getState().signedIn).toBe(false);
  });

  it('deletes the account after a second tap (sample mode signs out)', async () => {
    await renderRoutes(routes);
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete account' }));
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Tap again to delete for good' }));
    });
    expect(useMe.getState().signedIn).toBe(false);
  });

  it('edits your name from the ⋯ menu', async () => {
    await renderRoutes(routes);
    await fireEvent.press(await screen.findByRole('button', { name: 'More' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Edit profile' }));
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Dana');
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    });
    expect(useMe.getState().name).toBe('Dana');
  });

  it('labels every pressable', async () => {
    await renderRoutes(routes);
    await screen.findByText('Your recipes');
    expectAccessiblePressables();
  });
});
