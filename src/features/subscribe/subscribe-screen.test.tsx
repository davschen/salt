/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';
import { testRouter } from 'expo-router/testing-library';

import { useMe } from '@/data';
import { SAMPLE_CREATORS } from '@/data/sample';

import { expectAccessiblePressables } from '../../../test/a11y';
import { hearAlert } from '../../../test/alert';
import { renderRoutes, resetMe } from '../../../test/render';
import { SubscribeScreen } from './subscribe-screen';

beforeEach(resetMe);

const routes = { index: () => null, 'subscribe/[id]': SubscribeScreen };

async function openSubscribe(creatorId = 'c-maria', creatorName = "Maria's kitchen") {
  await renderRoutes(routes, '/');
  await testRouter.push(`/subscribe/${creatorId}`);
  await screen.findByText(creatorName);
}

describe('Subscribe functionality', () => {
  it('preselects the monthly plan and shows both prices', async () => {
    await openSubscribe();
    expect(screen.getByText('$5 a month')).toBeOnTheScreen();
    expect(screen.getByText('Cancel anytime')).toBeOnTheScreen();
    expect(screen.getByText('$40 a year')).toBeOnTheScreen();
    expect(screen.getByText('Save 33%')).toBeOnTheScreen();
    const [month, year] = screen.getAllByRole('radio');
    expect(month).toBeChecked();
    expect(year).not.toBeChecked();
    await fireEvent.press(year);
    expect(month).not.toBeChecked();
    expect(year).toBeChecked();
  });

  it('offers the creator’s free trial to a fan who hasn’t subscribed before', async () => {
    const maria = SAMPLE_CREATORS.find((c) => c.id === 'c-maria')!;
    maria.trialDays = 7;
    try {
      await openSubscribe();
      expect(
        screen.getByText('7 days free, then billed monthly. Cancel anytime'),
      ).toBeOnTheScreen();
      expect(screen.getByText('7 days free, then billed yearly. Save 33%')).toBeOnTheScreen();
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
      expect(screen.getByText('Cancel anytime')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Subscribe' })).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Start free trial' })).toBeNull();
    } finally {
      maria.trialDays = undefined;
    }
  });

  it('subscribes and goes back', async () => {
    await openSubscribe();
    await fireEvent.press(screen.getByRole('button', { name: 'Subscribe' }));
    expect(screen).toHavePathname('/');
    expect(useMe.getState().subscriptions).toContain('c-maria');
  });

  it('shows Cancel subscription for a subscribed creator and removes it', async () => {
    await act(() => useMe.setState({ subscriptions: ['c-maria'] }));
    const { say } = hearAlert();
    await openSubscribe();
    expect(
      screen.getByText("You're subscribed. Every recipe, full videos and cook mode."),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel subscription' }));
    // Asked first: nothing is lost by the first tap.
    expect(useMe.getState().subscriptions).toContain('c-maria');
    await say('Cancel subscription');
    expect(screen).toHavePathname('/');
    expect(useMe.getState().subscriptions).not.toContain('c-maria');
  });

  it('shows when a cancelled subscription ends and offers no cancel button', async () => {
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
});

describe('Subscribe accessibility', () => {
  it('labels every pressable and reports the selected plan', async () => {
    await openSubscribe();
    expectAccessiblePressables();
    expect(screen.getByRole('button', { name: 'Close' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Subscribe' })).toBeOnTheScreen();
    const [month, year] = screen.getAllByRole('radio');
    expect(month).toBeChecked();
    expect(year).not.toBeChecked();
  });

  it('labels every pressable for a subscribed creator', async () => {
    await act(() => useMe.setState({ subscriptions: ['c-maria'] }));
    await openSubscribe();
    expectAccessiblePressables();
    expect(screen.getByRole('button', { name: 'Cancel subscription' })).toBeOnTheScreen();
  });

  it('reports the yearly plan checked after choosing it', async () => {
    await openSubscribe();
    const year = screen.getAllByRole('radio')[1];
    await fireEvent.press(year);
    expect(screen.getAllByRole('radio')[0]).not.toBeChecked();
    expect(screen.getAllByRole('radio')[1]).toBeChecked();
  });
});

describe('Subscribe edge cases', () => {
  it("shows another creator's prices", async () => {
    await openSubscribe('c-kenji', 'Kenji Park');
    expect(screen.getByText('$6 a month')).toBeOnTheScreen();
    expect(screen.getByText('$48 a year')).toBeOnTheScreen();
  });
});
