/// <reference types="jest" />

import { fireEvent, screen } from '@testing-library/react-native';

import { useMe } from '@/data';
import { useFollowFlow } from '@/lib/follow-flow';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { CreatorScreen } from './creator-screen';
import { FollowFlow } from './follow-flow';

jest.mock('lucide-react-native', () => ({
  ArrowLeft: () => null,
  Lock: () => null,
  LockOpen: () => null,
}));

function CreatorWithFlow() {
  return (
    <>
      <CreatorScreen />
      <FollowFlow />
    </>
  );
}

const routes = {
  'creator/[id]': CreatorWithFlow,
  'subscribe/[id]': () => null,
  'sign-in': () => null,
};

beforeEach(() => {
  resetMe();
  useFollowFlow.setState({ creatorId: null, offered: [] });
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
