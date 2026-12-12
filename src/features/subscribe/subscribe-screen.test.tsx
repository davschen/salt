/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';
import { testRouter } from 'expo-router/testing-library';

import { useMe } from '@/data';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { SubscribeScreen } from './subscribe-screen';

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Icon = (props: object) => React.createElement(View, props);
  return new Proxy({}, { get: () => Icon });
});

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

  it('subscribes and goes back', async () => {
    await openSubscribe();
    await fireEvent.press(screen.getByRole('button', { name: 'Subscribe' }));
    expect(screen).toHavePathname('/');
    expect(useMe.getState().subscriptions).toContain('c-maria');
  });

  it('shows Cancel subscription for a subscribed creator and removes it', async () => {
    await act(() => useMe.setState({ subscriptions: ['c-maria'] }));
    await openSubscribe();
    expect(
      screen.getByText("You're subscribed. Every recipe, full videos and cook mode."),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel subscription' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Tap again to cancel' }));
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
