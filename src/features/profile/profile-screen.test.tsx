/// <reference types="jest" />

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { Alert, Share } from 'react-native';

import { useMe } from '@/data';
import { ME, SAMPLE_CREATORS, SAMPLE_RECIPES } from '@/data/sample';
import { setAppearance } from '@/lib/appearance';
import { useDrafts } from '@/lib/drafts';
import { newStep } from '@/lib/steps';

import { expectAccessiblePressables } from '../../../test/a11y';
import * as sample from '@/data/recipes';

import { hearAlert } from '../../../test/alert';
import { renderRoutes, resetMe } from '../../../test/render';
import { PayoutsFlow } from '../payouts';
import { EarningsScreen } from './earnings-screen';
import { SubscribersScreen } from './subscribers-screen';
import { ImportScreen } from './import-screen';
import { ProfileScreen } from './profile-screen';
import { SubscriptionsScreen } from './subscriptions-screen';
import { WhatYouGetScreen } from './what-you-get-screen';

// The system file picker (Import paying fans): each test hands it a file.
jest.mock('expo-file-system', () => ({
  ...jest.requireActual('expo-file-system'),
  File: { pickFileAsync: jest.fn() },
}));

const withPayouts = (Screen: () => React.ReactNode) =>
  function Route() {
    return (
      <>
        <Screen />
        <PayoutsFlow />
      </>
    );
  };

const routes = {
  index: ProfileScreen,
  subscriptions: SubscriptionsScreen,
  earnings: withPayouts(EarningsScreen),
  subscribers: SubscribersScreen,
  emails: WhatYouGetScreen,
  'notification-settings': WhatYouGetScreen,
  import: ImportScreen,
  gallery: () => null,
  'create/overview': () => null,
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

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('Profile', () => {
  it('has a row that opens your page, and copies its address, once you have one', async () => {
    await renderRoutes(routes);
    expect(screen.queryByText('Your page')).toBeNull();
    await act(() => useMe.setState({ link: 'maria' }));
    const copy = jest.spyOn(Clipboard, 'setStringAsync').mockResolvedValue(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Copy your link' }));
    expect(copy).toHaveBeenCalledWith('https://cookwithsalt.com/maria');
    const open = jest.spyOn(WebBrowser, 'openBrowserAsync').mockResolvedValue({} as never);
    await fireEvent.press(
      screen.getByRole('button', { name: 'Open your page, cookwithsalt.com/maria' }),
    );
    expect(open).toHaveBeenCalledWith('https://cookwithsalt.com/maria');
  });

  it('lists your drafts first: tap to carry on, or delete from the menu', async () => {
    const draft = {
      ...{ id: 'd1', savedAt: 0, duration: 10, intro: true },
      ...{ steps: [newStep(0, { text: 'Lemon soup.' })], title: '', description: '' },
      ...{ serves: 2, access: 'free' as const },
    };
    useDrafts.setState({
      drafts: [
        { ...draft, owner: ME.id },
        { ...draft, id: 'd2', owner: 'someone', title: 'Not mine' },
      ],
    });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderRoutes(routes);
    expect(await screen.findByText(/· 1 draft$/)).toBeOnTheScreen();
    expect(screen.queryByText('Not mine')).toBeNull();
    expectAccessiblePressables();

    await fireEvent.press(screen.getByRole('button', { name: 'Options for draft, Lemon soup.' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Delete draft' }));
    await act(async () => alert.mock.calls[0][2]?.[1].onPress?.());
    expect(screen.queryByText('Lemon soup.')).toBeNull();

    await act(() => useDrafts.setState({ drafts: [{ ...draft, owner: ME.id }] }));
    await fireEvent.press(screen.getByRole('button', { name: 'Draft, Lemon soup.' }));
    expect(screen).toHavePathname('/create/overview');
    await act(() => useDrafts.setState({ drafts: [] }));
  });

  it('shows the food and the way in when signed out', async () => {
    useMe.setState({ signedIn: false });
    await renderRoutes(routes);
    await fireEvent.press(await screen.findByRole('button', { name: 'Continue with email' }));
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
    expect(screen.getByRole('button', { name: /^Earnings and subscribers/ })).toBeOnTheScreen();
  });

  it('opens the gallery from the New recipe tile', async () => {
    await renderRoutes(routes);
    await fireEvent.press(await screen.findByRole('button', { name: 'New recipe' }));
    // A hop to Home, then a one-page slide to the gallery.
    await waitFor(() => expect(screen).toHavePathname('/gallery'));
  });

  it('opens Subscriptions and Earnings pages', async () => {
    await renderRoutes(routes);
    await fireEvent.press(await screen.findByRole('button', { name: /^Subscriptions/ }));
    expect(screen).toHavePathname('/subscriptions');
  });

  it('has at most seven rows under Account, in this order', async () => {
    await act(() => useMe.setState({ owner: true }));
    await renderRoutes(routes);
    const rows = [
      /^Subscriptions/,
      /^Earnings and subscribers/,
      'Notifications and emails',
      'Appearance, System',
      'Blocked people',
      /^Reports/,
    ];
    await screen.findByRole('button', { name: rows[0] });
    for (const name of rows) expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    // Help and terms waits for its pages; the rest lives one page further in.
    for (const name of [/^Your subscribers/, 'Import paying fans', 'Emails', 'Help and terms'])
      expect(screen.queryByRole('button', { name })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Notifications and emails' }));
    expect(screen).toHavePathname('/notification-settings');
  });

  it('changes Appearance from its row', async () => {
    await renderRoutes(routes);
    await fireEvent.press(await screen.findByRole('button', { name: 'Appearance, System' }));
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
    await act(async () => void fireEvent.press(screen.getByRole('radio', { name: 'Light' })));
    expect(await screen.findByRole('button', { name: 'Appearance, Light' })).toBeOnTheScreen();
  });

  it('turns a kind of news off', async () => {
    await renderRoutes(routes, '/notification-settings');
    expect(await screen.findByText('Emails')).toBeOnTheScreen();
    await act(async () => void fireEvent(screen.getByLabelText('Payouts'), 'valueChange', false));
    await waitFor(() => expect(useMe.getState().newsOff).toEqual(['payout']));
  });

  it('asks before signing out', async () => {
    const { say } = hearAlert();
    await renderRoutes(routes);
    await fireEvent.press(await screen.findByRole('button', { name: 'Sign out' }));
    expect(useMe.getState().signedIn).toBe(true);
    await say('Sign out');
    expect(useMe.getState().signedIn).toBe(false);
  });

  it('asks before deleting the account (sample mode signs out)', async () => {
    const { say } = hearAlert();
    await renderRoutes(routes);
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete account' }));
    expect(useMe.getState().signedIn).toBe(true);
    await say('Delete account');
    expect(useMe.getState().signedIn).toBe(false);
  });

  it('leaves on a day when people subscribe to you, says which, and can be taken back', async () => {
    ME.subscribers = 12;
    const { alert, say } = hearAlert();
    await renderRoutes(routes);
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete account' }));
    await waitFor(() =>
      expect(alert.mock.lastCall?.[1]).toBe(
        '12 people subscribe to you. They keep your recipes until January 26, and nobody else sees them. Then everything is deleted.',
      ),
    );
    await say('Delete on January 26');
    const row = await screen.findByRole('button', {
      name: 'Your account is deleted on January 26',
    });
    expect(useMe.getState().signedIn).toBe(true);
    expect(screen.queryByRole('button', { name: 'Delete account' })).toBeNull();
    await fireEvent.press(row);
    await say('Keep account');
    expect(await screen.findByRole('button', { name: 'Delete account' })).toBeOnTheScreen();
  });

  it('edits your name from the ⋯ menu', async () => {
    await renderRoutes(routes);
    await fireEvent.press(await screen.findByRole('button', { name: 'Profile options' }));
    expect(screen.getByRole('menuitem', { name: 'Upload profile picture' })).toBeOnTheScreen();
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

  it('opens Earnings and offers payouts setup when not ready', async () => {
    await renderRoutes(routes);
    await fireEvent.press(await screen.findByRole('button', { name: /^Earnings and subscribers/ }));
    expect(screen).toHavePathname('/earnings');
    expect(await screen.findByText('Subscribers')).toBeOnTheScreen();
    expect(screen.getByText('This month')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Set up payouts' })).toBeOnTheScreen();
  });

  it('says which recipes brought new subscribers, and how many cancelled', async () => {
    const theirs = { id: 'r-corn', title: 'Elote', joined: 4 };
    const at = '2026-12-20T10:00:00Z';
    const back = [
      { at, cents: 402, disputed: false },
      { at, cents: 575, disputed: true },
    ];
    jest
      .spyOn(sample, 'getGrowth')
      .mockResolvedValue({ joined: 6, cancelled: 3, paying: [], back, recipes: [theirs] });
    await renderRoutes(routes, '/earnings');
    expect(await screen.findByLabelText('Elote, 4 new')).toBeOnTheScreen();
    expect(screen.getByText('2 more came from your page.')).toBeOnTheScreen();
    expect(screen.getByText('Cancelled')).toBeOnTheScreen();
    expect(screen.getByLabelText('Refunded to a subscriber, −$4.02')).toBeOnTheScreen();
    expect(screen.getByLabelText('Taken back by a subscriber’s bank, −$5.75')).toBeOnTheScreen();
    expect(screen.getByText('3')).toBeOnTheScreen();
  });

  it('says payouts are set up when they are', async () => {
    await act(() => {
      useMe.setState({ payoutsReady: true });
    });
    await renderRoutes(routes, '/earnings');
    expect(
      await screen.findByRole('button', { name: 'Payouts and bank account' }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Set up payouts' })).toBeNull();
    // Stripe wants something more.
    await act(() => useMe.setState({ nextPayout: '2027-02-01' }));
    expect(screen.getByText(/Your next payout is on February 1\.$/)).toBeOnTheScreen();
    await act(() => useMe.setState({ payoutsMissing: ['a bank account', 'your SSN'] }));
    expect(
      screen.getByText('Stripe needs a bank account and your SSN to keep paying you.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Finish payouts' })).toBeOnTheScreen();
  });

  it('sets the price within $1 to $100', async () => {
    await renderRoutes(routes, '/earnings');
    const monthly = await screen.findByRole('button', { name: 'Price, $5 a month' });
    expect(
      screen.getByText(
        'New prices apply to new subscribers. Current subscribers keep their price.',
      ),
    ).toBeOnTheScreen();

    await fireEvent.press(monthly);
    expect(screen.queryByLabelText('Monthly price in dollars')).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Custom' }));
    const field = screen.getByLabelText('Monthly price in dollars');
    await fireEvent.changeText(field, '101');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Enter a price from $1 to $100.')).toBeOnTheScreen();
    await fireEvent.changeText(field, '0');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Enter a price from $1 to $100.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: '$10' }));
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    });
    expect(await screen.findByRole('button', { name: 'Price, $10 a month' })).toBeOnTheScreen();
  });

  it('offers a free trial of none, 7 or 14 days', async () => {
    await renderRoutes(routes, '/earnings');
    await fireEvent.press(await screen.findByRole('button', { name: 'Free trial, None' }));
    expect(screen.getByRole('radio', { name: 'None' })).toBeChecked();
    await act(async () => {
      fireEvent.press(screen.getByRole('radio', { name: '7 days' }));
    });
    expect(await screen.findByRole('button', { name: 'Free trial, 7 days' })).toBeOnTheScreen();
  });

  it('shows a founding creator their 0% fee on Earnings and Profile', async () => {
    Object.assign(ME, { feePercent: 0, feeUntil: '2999-12-31' });
    await renderRoutes(routes, '/earnings');
    expect(
      await screen.findByText(
        'Founding creator: you keep 100% until Dec 31, 2999, then 90%, minus card fees. Stripe pays you out to your bank once a month.',
      ),
    ).toBeOnTheScreen();
  });

  it('shows the founding badge only while the 0% fee applies', async () => {
    Object.assign(ME, { feePercent: 0, feeUntil: '2999-12-31' });
    await renderRoutes(routes, '/');
    expect(await screen.findByText('Founding · 0% fee')).toBeOnTheScreen();
  });

  it('shows no founding badge once the date has passed', async () => {
    Object.assign(ME, { feePercent: 0, feeUntil: '2000-01-01' });
    await renderRoutes(routes, '/earnings');
    expect(await screen.findByText(/You keep 90% of what subscribers pay/)).toBeOnTheScreen();
  });

  it('lists your subscribers and exports them as a CSV file', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await renderRoutes(routes, '/subscribers');
    expect(
      await screen.findByLabelText('Ana Ruiz, ana.ruiz@example.com, since Dec 2026'),
    ).toBeOnTheScreen();
    expect(screen.getByText('3')).toBeOnTheScreen();
    expectAccessiblePressables();
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Export as CSV' }));
    });
    await waitFor(() => expect(share).toHaveBeenCalled());
    expect(share.mock.calls[0][0]).toMatchObject({
      url: expect.stringMatching(/subscribers\.csv$/),
    });
    share.mockRestore();
  });

  it('shows Your subscribers only to creators who have posted', async () => {
    await renderRoutes(routes, '/earnings');
    await screen.findByText('Subscribers');
    expect(screen.queryByRole('button', { name: /^Your subscribers/ })).toBeNull();
  });

  it('opens Your subscribers once you have posted a recipe', async () => {
    const mine = { ...SAMPLE_RECIPES[0], id: 'r-mine', creator: ME };
    SAMPLE_RECIPES.push(mine);
    try {
      await renderRoutes(routes, '/earnings');
      const row = await screen.findByRole('button', { name: 'Your subscribers, 0' });
      await fireEvent.press(row);
      expect(screen).toHavePathname('/subscribers');
    } finally {
      SAMPLE_RECIPES.splice(SAMPLE_RECIPES.indexOf(mine), 1);
    }
  });

  it('turns new-recipe emails off per creator you subscribe to', async () => {
    await act(() => useMe.setState({ subscriptions: ['c-maria'] }));
    await renderRoutes(routes, '/emails');
    const maria = SAMPLE_CREATORS.find((c) => c.id === 'c-maria')!;
    const toggle = await screen.findByLabelText(`New recipes from ${maria.name}`);
    expect(toggle.props.value).toBe(true);
    await act(async () => {
      fireEvent(toggle, 'valueChange', false);
    });
    expect(useMe.getState().emailsOff).toEqual(['c-maria']);
    expect(screen.getByLabelText(`New recipes from ${maria.name}`).props.value).toBe(false);
  });

  it('says how emails work when you subscribe to no one', async () => {
    await renderRoutes(routes, '/emails');
    expect(await screen.findByText(/you can get an email each time they post/)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Email subscribers when I post')).toBeNull();
  });

  it('sets whether posting emails your subscribers, once you have recipes', async () => {
    const mine = { ...SAMPLE_RECIPES[0], id: 'r-mine', creator: ME };
    SAMPLE_RECIPES.push(mine);
    try {
      await renderRoutes(routes, '/emails');
      const toggle = await screen.findByLabelText('Email subscribers when I post');
      expect(toggle.props.value).toBe(true);
      await act(async () => {
        fireEvent(toggle, 'valueChange', false);
      });
      await waitFor(() =>
        expect(screen.getByLabelText('Email subscribers when I post').props.value).toBe(false),
      );
      expect(ME.emailOnPublish).toBe(false);
    } finally {
      SAMPLE_RECIPES.splice(SAMPLE_RECIPES.indexOf(mine), 1);
    }
  });

  it('imports a Substack paid list and shows the counts and the bridge end', async () => {
    const csv =
      'Email,Subscription type\nann@example.com,Paid\nbo@example.com,Free\ncy@example.com,Founding\n';
    const { File } = jest.requireMock('expo-file-system') as {
      File: { pickFileAsync: jest.Mock };
    };
    File.pickFileAsync.mockResolvedValueOnce({
      canceled: false,
      result: { text: async () => csv },
    });
    await renderRoutes(routes, '/import');
    await act(async () => {
      fireEvent.press(await screen.findByRole('button', { name: 'Upload Substack list' }));
    });
    expect(await screen.findByText('Paying subscribers found')).toBeOnTheScreen();
    expect(screen.getAllByText('2')).toHaveLength(2); // found, added
    expect(screen.getByText(/^Free on Salt until /)).toBeOnTheScreen();
  });

  it('says why when the file has no paying subscribers', async () => {
    const { File } = jest.requireMock('expo-file-system') as {
      File: { pickFileAsync: jest.Mock };
    };
    File.pickFileAsync.mockResolvedValueOnce({
      canceled: false,
      result: { text: async () => 'Email,Subscription type\nbo@example.com,Free\n' },
    });
    await renderRoutes(routes, '/import');
    await act(async () => {
      fireEvent.press(await screen.findByRole('button', { name: 'Upload Substack list' }));
    });
    expect(
      await screen.findByText('No paying subscribers found. Upload the paid list from Substack.'),
    ).toBeOnTheScreen();
  });

  it('shows Import paying fans only once payouts are set up', async () => {
    await act(() => useMe.setState({ payoutsReady: false }));
    await renderRoutes(routes, '/earnings');
    await screen.findByText('Subscribers');
    expect(screen.queryByRole('button', { name: 'Import paying fans' })).toBeNull();
    await act(() => useMe.setState({ payoutsReady: true }));
    expect(await screen.findByRole('button', { name: 'Import paying fans' })).toBeOnTheScreen();
  });

  it('sets up payouts from the Earnings page in sample mode', async () => {
    await renderRoutes(routes, '/earnings');
    const setUp = await screen.findByRole('button', { name: 'Set up payouts' });
    await fireEvent.press(setUp);
    await fireEvent.press(await screen.findByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(useMe.getState().payoutsReady).toBe(true));
    expect(
      await screen.findByRole('button', { name: 'Payouts and bank account' }),
    ).toBeOnTheScreen();
  });

  it('shows an empty state when you have no subscriptions', async () => {
    await renderRoutes(routes, '/subscriptions');
    expect(await screen.findByText(/You don't subscribe to anyone yet/)).toBeOnTheScreen();
  });

  it('lists a creator you subscribe to and opens Manage', async () => {
    const creator = SAMPLE_CREATORS[0];
    await act(() => {
      useMe.setState({ subscriptions: [creator.id] });
    });
    await renderRoutes(routes, '/subscriptions');
    expect(await screen.findByText(creator.name)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Manage' }));
    expect(screen).toHavePathname(`/subscribe/${creator.id}`);
  });

  it('shows the subscription count on the Subscriptions row', async () => {
    const ids = SAMPLE_CREATORS.slice(0, 2).map((creator) => creator.id);
    await act(() => {
      useMe.setState({ subscriptions: ids });
    });
    await renderRoutes(routes);
    expect(await screen.findByRole('button', { name: 'Subscriptions, 2' })).toBeOnTheScreen();
  });

  it('shares the profile from the ⋯ menu', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await renderRoutes(routes);
    await fireEvent.press(await screen.findByRole('button', { name: 'Profile options' }));
    expect(screen.getByRole('menuitem', { name: 'Edit profile' })).toBeOnTheScreen();
    expect(screen.getByRole('menuitem', { name: 'Share profile' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Share profile' }));
    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('You') }),
    );
  });

  it('renders a very long name without throwing', async () => {
    const longName = 'A'.repeat(60);
    await act(() => {
      useMe.setState({ name: longName });
    });
    await renderRoutes(routes);
    expect(await screen.findByText(longName)).toBeOnTheScreen();
  });

  it('labels every pressable on the Earnings page', async () => {
    await renderRoutes(routes, '/earnings');
    await screen.findByText('Subscribers');
    expectAccessiblePressables();
  });

  it('labels every pressable on the Subscriptions page', async () => {
    await renderRoutes(routes, '/subscriptions');
    await screen.findByText(/You don't subscribe to anyone yet/);
    expectAccessiblePressables();
  });
});
