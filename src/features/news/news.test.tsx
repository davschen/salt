/// <reference types="jest" />

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';

import { useMe } from '@/data';
import { useCommentsFlow } from '@/lib/comments-flow';
import { usePhoneNews } from '@/lib/phone-news';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { NewsFlow, NewsScreen, NewsSettingsScreen } from '.';

const { tap } = Notifications as unknown as { tap: (response: unknown) => void };
const Blank = () => null;
const routes = {
  index: NewsFlow,
  notifications: NewsScreen,
  'notification-settings': NewsSettingsScreen,
  'recipe/[id]': Blank,
  subscribers: Blank,
  earnings: Blank,
};
const press = async (name: string | RegExp) =>
  fireEvent.press(await screen.findByRole('button', { name }));

beforeEach(() => {
  resetMe();
  usePhoneNews.setState({ says: 'yes', offered: false });
  useCommentsFlow.setState({ recipeId: null, open: false, commentId: undefined });
});

describe('Notifications', () => {
  it('lists what happened, and each opens its own page', async () => {
    await renderRoutes(routes, '/notifications');
    expect(await screen.findByRole('button', { name: /^New\. .* posted / })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Ana Ruiz and 2 others subscribed/ })).toBeTruthy();
    expectAccessiblePressables();
    await press(/replied to you/);
    expect(useCommentsFlow.getState()).toMatchObject({ open: true });
    expect(useCommentsFlow.getState().commentId).toBeTruthy();
    await press(/182\.40 is on its way to your bank/);
    expect(screen).toHavePathname('/earnings');
  });

  it('says so when the phone doesn’t show them', async () => {
    usePhoneNews.setState({ says: 'no' });
    await renderRoutes(routes, '/notifications');
    expect(await screen.findByRole('button', { name: 'Open Settings' })).toBeOnTheScreen();
  });

  it('turns a kind off', async () => {
    await renderRoutes(routes, '/notification-settings');
    await fireEvent(await screen.findByLabelText('Payouts'), 'valueChange', false);
    await waitFor(() => expect(useMe.getState().newsOff).toEqual(['payout']));
  });

  it('opens what a notification on the phone is about, and leaves cook timers alone', async () => {
    await renderRoutes(routes, '/');
    const about = (data: object) => ({ notification: { request: { content: { data } } } });
    await act(async () => tap(about({ recipeId: 'r-1', step: 2, timer: true })));
    expect(screen).toHavePathname('/');
    await act(async () => tap(about({ kind: 'recipe', recipeId: 'r-1' })));
    await waitFor(() => expect(screen).toHavePathname('/recipe/r-1'));
  });
});
