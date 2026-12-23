/// <reference types="jest" />

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';

import { useMe } from '@/data';
import { useFollowFlow } from '@/lib/follow-flow';
import { usePhoneNews } from '@/lib/phone-news';
import { ToastHost } from '@/ui';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { CreatorScreen } from './creator-screen';
import { FollowFlow } from './follow-flow';

function CreatorWithFlow() {
  return (
    <>
      <CreatorScreen />
      <FollowFlow />
      <ToastHost above={0} />
    </>
  );
}

/** What the phone answers about notifications. */
const phone = (status: string) => {
  const answer = { status, granted: status === 'granted' } as never;
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(answer);
  jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValue(answer);
};
/** Someone with nothing paid. */
const FREE = 'c-theo';

const routes = {
  'creator/[id]': CreatorWithFlow,
  'subscribe/[id]': () => null,
  'sign-in': () => null,
};

beforeEach(() => {
  resetMe();
  useFollowFlow.setState({ creatorId: null, offered: [] });
  usePhoneNews.setState({ says: null, offered: false });
  void AsyncStorage.clear();
  phone('granted');
});

describe('News of someone you follow', () => {
  const follow = async (id: string) => {
    await renderRoutes(routes, `/creator/${id}`);
    await fireEvent.press(await screen.findByRole('button', { name: 'Follow' }));
  };

  it('asks once, then the phone does', async () => {
    phone('undetermined');
    await follow(FREE);
    expect(await screen.findByText('Want to know when they post a recipe?')).toBeOnTheScreen();
    expectAccessiblePressables();
    phone('granted');
    await fireEvent.press(screen.getByRole('button', { name: 'Tell me' }));
    expect(await screen.findByText(/^You’ll hear when .* posts$/)).toBeOnTheScreen();
    expect(screen.queryByText('Want to know when they post a recipe?')).toBeNull();
  });

  it('never asks again after Not now', async () => {
    phone('undetermined');
    await follow(FREE);
    await fireEvent.press(await screen.findByRole('button', { name: 'Not now' }));
    await act(() => {
      useMe.setState({ following: [] });
      useFollowFlow.setState({ creatorId: null, offered: [] });
    });
    await fireEvent.press(await screen.findByRole('button', { name: 'Follow' }));
    await waitFor(() => expect(useFollowFlow.getState().creatorId).toBeNull());
    expect(screen.queryByText('Want to know when they post a recipe?')).toBeNull();
  });

  it('only says so when the phone has said yes already, with a way to turn them off', async () => {
    await follow(FREE);
    await fireEvent.press(await screen.findByRole('button', { name: 'Turn off' }));
    expect(useMe.getState().quiet).toEqual([FREE]);
  });
});

describe('Follow drawer', () => {
  it('follows at once, then offers a subscription', async () => {
    await renderRoutes(routes, '/creator/c-maria');

    await fireEvent.press(await screen.findByRole('button', { name: 'Follow' }));

    expect(useMe.getState().following).toEqual(['c-maria']);
    expect(await screen.findByText("You're following Maria's kitchen")).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Not now' })).toBeOnTheScreen();
    expectAccessiblePressables();
  });

  it('keeps the follow after Not now', async () => {
    await renderRoutes(routes, '/creator/c-maria');

    await fireEvent.press(await screen.findByRole('button', { name: 'Follow' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Not now' }));

    expect(screen.queryByText("You're following Maria's kitchen")).toBeNull();
    expect(useMe.getState().following).toEqual(['c-maria']);
    expect(screen.getByRole('button', { name: 'Following' })).toBeOnTheScreen();
  });

  it('opens the subscribe page from the drawer', async () => {
    await renderRoutes(routes, '/creator/c-maria');

    await fireEvent.press(await screen.findByRole('button', { name: 'Follow' }));
    await screen.findByText("You're following Maria's kitchen");
    // The page's own Subscribe button comes first; the drawer's is the second.
    const [, drawer] = screen.getAllByRole('button', { name: 'Subscribe · $5/month' });
    await fireEvent.press(drawer);

    expect(screen).toHavePathname('/subscribe/c-maria');
    expect(useFollowFlow.getState().creatorId).toBeNull();
  });

  it('shows once per creator per session', async () => {
    await renderRoutes(routes, '/creator/c-maria');

    await fireEvent.press(await screen.findByRole('button', { name: 'Follow' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Not now' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Following' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Follow' }));

    expect(useMe.getState().following).toEqual(['c-maria']);
    expect(screen.queryByText("You're following Maria's kitchen")).toBeNull();
  });

  it('stays closed for creators with only free recipes', async () => {
    await renderRoutes(routes, '/creator/c-theo');

    await fireEvent.press(await screen.findByRole('button', { name: 'Follow' }));

    expect(useMe.getState().following).toEqual(['c-theo']);
    expect(screen.queryByText("You're following Theo cooks")).toBeNull();
  });

  it('does nothing on unfollow', async () => {
    useMe.setState({ following: ['c-maria'] });
    await renderRoutes(routes, '/creator/c-maria');

    await fireEvent.press(await screen.findByRole('button', { name: 'Following' }));

    expect(useMe.getState().following).toEqual([]);
    expect(useFollowFlow.getState().creatorId).toBeNull();
  });
});
