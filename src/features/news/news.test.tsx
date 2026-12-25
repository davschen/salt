/// <reference types="jest" />

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';

import { useMe } from '@/data';
import { useNowPlaying } from '@/lib/now-playing';
import { usePhoneNews } from '@/lib/phone-news';
import { ToastHost } from '@/ui';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { NewsFlow, NewsScreen, NewsSettingsScreen } from '.';

const { tap } = Notifications as unknown as { tap: (response: unknown) => void };
const Blank = () => null;
const WithToasts = () => (
  <>
    <NewsFlow />
    <ToastHost above={0} />
  </>
);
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
  useNowPlaying.setState({ startAt: null });
});

describe('Notifications', () => {
  it('lists what happened, and each opens its own page', async () => {
    await renderRoutes(routes, '/notifications');
    expect(await screen.findByRole('button', { name: /^New\. .* posted / })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Ana Ruiz and 2 others subscribed/ })).toBeTruthy();
    expectAccessiblePressables();
    await press(/182\.40 is on its way to your bank/);
    expect(screen).toHavePathname('/earnings');
  });

  it('opens the recipe with its comments when one isn’t about a step', async () => {
    await renderRoutes(routes, '/notifications');
    await press(/replied to you/);
    await waitFor(() => expect(screen).toHavePathname('/recipe/r-chicken'));
    expect(useNowPlaying.getState().startAt).toMatchObject({ time: 0, about: { point: 'm1' } });
    expect(useNowPlaying.getState().startAt?.about?.step).toBeUndefined();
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

  const about = (data: object) => ({ notification: { request: { content: { data } } } });

  it('opens a comment on a step where it is about', async () => {
    await renderRoutes(routes, '/');
    await act(async () => tap(about({ kind: 'comment', recipeId: 'r-cake', commentId: 'm5' })));
    await waitFor(() => expect(screen).toHavePathname('/recipe/r-cake'));
    expect(useNowPlaying.getState().startAt).toEqual({
      ...{ recipeId: 'r-cake', time: 8 },
      about: { point: 'm5', step: { number: 1, moment: 8 } },
    });
  });

  it('says so when the comment or the recipe is gone', async () => {
    await renderRoutes({ ...routes, index: WithToasts }, '/');
    await act(async () => tap(about({ kind: 'reply', recipeId: 'r-cake', commentId: 'gone' })));
    expect(await screen.findByText('That comment isn’t there any more')).toBeOnTheScreen();
    expect(screen).toHavePathname('/');
    await act(async () => tap(about({ kind: 'comment', recipeId: 'r-gone', commentId: 'm5' })));
    await act(async () => {});
    expect(screen).toHavePathname('/');
  });
});
