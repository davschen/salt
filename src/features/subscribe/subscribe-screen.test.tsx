/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';
import { testRouter } from 'expo-router/testing-library';

import { Closed, useMe } from '@/data';
import { paired } from '@/lib/sentences';
import { SAMPLE_CREATORS } from '@/data/sample';

import { expectAccessiblePressables } from '../../../test/a11y';
import { hearAlert } from '../../../test/alert';
import { renderRoutes, resetMe } from '../../../test/render';
import { SubscribeScreen } from './subscribe-screen';

beforeEach(resetMe);

/** Its last two words stay together. */
const says = (line: string) => screen.getByText(paired(line));

const routes = { index: () => null, 'subscribe/[id]': SubscribeScreen };

async function openSubscribe(creatorId = 'c-maria', creatorName = "Maria's kitchen") {
  await renderRoutes(routes, '/');
  await testRouter.push(`/subscribe/${creatorId}`);
  await screen.findByText(creatorName);
}

describe('Subscribe functionality', () => {
  it('has one button, by the month', async () => {
    await openSubscribe();
    expect(screen.getByRole('button', { name: 'Subscribe for $5 a month' })).toBeOnTheScreen();
    expect(says('Renews every month. Cancel anytime.')).toBeOnTheScreen();
    expect(says('You pay on Stripe’s secure page.')).toBeOnTheScreen();
    expect(screen.queryByText(/year/)).toBeNull();
  });

  it('waits after paying, without a second button, and goes back once you’re in', async () => {
    await openSubscribe();
    jest.useFakeTimers();
    await act(() => useMe.setState({ paying: { 'c-maria': Date.now() } }));
    expect(says('Getting your subscription ready')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Subscribe/ })).toBeBusy();
    await act(() => jest.advanceTimersByTime(20_000));
    expect(
      says('You’ve paid. This can take a minute, and you’ll get in by yourself.'),
    ).toBeOnTheScreen();
    await act(() => useMe.setState({ subscriptions: ['c-maria'], paying: {} }));
    expect(screen).toHavePathname('/');
    jest.useRealTimers();
  });

  it('says so when subscribing is closed for a moment', async () => {
    const { subscribe } = useMe.getState();
    await act(() => useMe.setState({ subscribe: () => Promise.reject(new Closed()) }));
    await openSubscribe();
    await fireEvent.press(screen.getByRole('button', { name: /^Subscribe/ }));
    expect(says('Subscribing is closed for a moment. Try again later.')).toBeOnTheScreen();
    await act(() => useMe.setState({ subscribe }));
  });

  it('offers the creator’s free trial to a fan who hasn’t subscribed before', async () => {
    const maria = SAMPLE_CREATORS.find((c) => c.id === 'c-maria')!;
    maria.trialDays = 7;
    try {
      await openSubscribe();
      expect(says('Free for 7 days, then $5 a month. Cancel anytime.')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Start free trial' })).toBeOnTheScreen();
    } finally {
      maria.trialDays = undefined;
    }
  });

  it('gives no second trial to a fan who subscribed before', async () => {
    const maria = SAMPLE_CREATORS.find((c) => c.id === 'c-maria')!;
    maria.trialDays = 7;
    await act(() => {
      useMe.setState({ subscribedBefore: ['c-maria'] });
    });
    try {
      await openSubscribe();
      expect(says('Renews every month. Cancel anytime.')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: /^Subscribe for/ })).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Start free trial' })).toBeNull();
    } finally {
      maria.trialDays = undefined;
    }
  });

  it('subscribes and goes back', async () => {
    await openSubscribe();
    await fireEvent.press(screen.getByRole('button', { name: /^Subscribe for/ }));
    expect(screen).toHavePathname('/');
    expect(useMe.getState().subscriptions).toContain('c-maria');
  });

  it('shows Cancel subscription for a subscribed creator and removes it', async () => {
    await act(() => useMe.setState({ subscriptions: ['c-maria'] }));
    const { say } = hearAlert();
    await openSubscribe();
    expect(says('You’re subscribed. Every recipe, full videos and cook mode.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel subscription' }));
    // Asked first: nothing is lost by the first tap.
    expect(useMe.getState().subscriptions).toContain('c-maria');
    await say('Cancel subscription');
    expect(screen).toHavePathname('/');
    expect(useMe.getState().subscriptions).not.toContain('c-maria');
  });

  it('shows when a cancelled subscription ends, without a cancel button', async () => {
    await act(() =>
      useMe.setState({
        subscriptions: ['c-maria'],
        ending: { 'c-maria': '2027-01-15T00:00:00Z' },
      }),
    );
    await openSubscribe();

    expect(screen.getByText(/Your subscription ends/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Cancel subscription' })).toBeNull();
    expectAccessiblePressables();
  });

  it('keeps a cancelled subscription after all, and goes back', async () => {
    await act(() =>
      useMe.setState({
        subscriptions: ['c-maria'],
        ending: { 'c-maria': '2027-01-15T00:00:00Z' },
      }),
    );
    await openSubscribe();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep subscription' }));
    expect(useMe.getState().ending).toEqual({});
    expect(useMe.getState().subscriptions).toEqual(['c-maria']);
    expect(screen).toHavePathname('/');
  });

  it('offers another card when the free trial ended with a declined one, and says cancelling ends it now', async () => {
    await act(() =>
      useMe.setState({ subscriptions: ['c-maria'], declined: ['c-maria'], unpaid: ['c-maria'] }),
    );
    const { alert } = hearAlert();
    await openSubscribe();
    expect(screen.getByText(/Your free trial is over/)).toBeOnTheScreen();
    expect(screen.queryByText(/You’re subscribed/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel subscription' }));
    expect(alert.mock.lastCall?.[1]).toBe('You haven’t paid anything, so it ends right away.');
    await fireEvent.press(screen.getByRole('button', { name: 'Change card' }));
    expect(useMe.getState().unpaid).toEqual([]);
    expect(screen).toHavePathname('/');
  });

  it('says why it can’t go on, and stays', async () => {
    const { subscribe } = useMe.getState();
    await act(() =>
      useMe.setState({
        subscriptions: ['c-maria'],
        ending: { 'c-maria': '2027-01-15T00:00:00Z' },
        subscribe: () => Promise.reject(new Closed('This creator is leaving Salt.')),
      }),
    );
    await openSubscribe();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep subscription' }));
    expect(says('This creator is leaving Salt.')).toBeOnTheScreen();
    expect(screen).toHavePathname('/subscribe/c-maria');
    await act(() => useMe.setState({ subscribe }));
  });
});

describe('Subscribe accessibility', () => {
  it('labels every pressable and is not busy', async () => {
    await openSubscribe();
    expectAccessiblePressables();
    expect(screen.getByRole('button', { name: 'Close' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Subscribe for/ })).toBeOnTheScreen();
  });

  it('labels every pressable for a subscribed creator', async () => {
    await act(() => useMe.setState({ subscriptions: ['c-maria'] }));
    await openSubscribe();
    expectAccessiblePressables();
    expect(screen.getByRole('button', { name: 'Cancel subscription' })).toBeOnTheScreen();
  });
});

describe('Subscribe edge cases', () => {
  it("shows another creator's price", async () => {
    await openSubscribe('c-kenji', 'Kenji Park');
    expect(screen.getByRole('button', { name: 'Subscribe for $6 a month' })).toBeOnTheScreen();
  });
});
