/// <reference types="jest" />

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import * as sample from '@/data/recipes';
import { useMe, type PayoutSession } from '@/data';
import { usePayoutsFlow } from '@/lib/payouts-flow';
import { ToastHost } from '@/ui';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { PayoutsFlow } from './payouts-flow';

// Stripe's own part is a web page in a native window: here, a button for each way it can end.
jest.mock('./stripe-sign-up', () => {
  const { Pressable: Way } = jest.requireActual('react-native');
  return {
    StripeSignUp: (p: { onExit: () => void; onFail: (why: string) => void }) => (
      <>
        <Way accessibilityRole="button" accessibilityLabel="Finish" onPress={p.onExit} />
        <Way accessibilityLabel="Break" onPress={() => p.onFail('offline')} />
      </>
    ),
  };
});

const Flow = () => (
  <>
    <PayoutsFlow />
    <ToastHost above={0} />
  </>
);
const real = useMe.getState();
const done = jest.fn();
const begin = async (session: PayoutSession | null) => {
  jest.spyOn(sample, 'payoutSession').mockResolvedValue(session);
  await renderRoutes({ index: Flow });
  await act(() => usePayoutsFlow.getState().start(done));
  await fireEvent.press(await screen.findByRole('button', { name: 'Continue' }));
};

beforeEach(() => {
  resetMe();
  done.mockClear();
  usePayoutsFlow.setState({ open: false });
});
afterEach(() => {
  jest.restoreAllMocks();
  useMe.setState({ setUpPayouts: real.setUpPayouts, checkPayouts: real.checkPayouts });
});

describe('Setting up payouts', () => {
  it('says what you need, then goes through Stripe inside the app', async () => {
    const page = jest.fn();
    useMe.setState({ checkPayouts: async () => true, setUpPayouts: page });
    await begin({ secret: 's', key: 'k' });
    expectAccessiblePressables();
    await fireEvent.press(await screen.findByRole('button', { name: 'Finish' }));
    expect(await screen.findByText('Payouts are set up')).toBeOnTheScreen();
    expect(done).toHaveBeenCalledWith('');
    expect(page).not.toHaveBeenCalled();
  });

  it('opens Stripe’s own page when there’s no session, or it doesn’t load', async () => {
    const page = jest.fn(async () => false);
    useMe.setState({ setUpPayouts: page });
    await begin(null);
    await waitFor(() =>
      expect(done).toHaveBeenCalledWith('Not finished yet. You can carry on where you left off.'),
    );
    expect(page).toHaveBeenCalledTimes(1);
  });

  it('falls back when Stripe’s part breaks', async () => {
    const page = jest.fn(async () => true);
    useMe.setState({ setUpPayouts: page });
    await begin({ secret: 's', key: 'k' });
    await fireEvent.press(await screen.findByLabelText('Break'));
    await waitFor(() => expect(page).toHaveBeenCalled());
  });

  it('says so when Stripe can’t be reached', async () => {
    useMe.setState({ setUpPayouts: () => Promise.reject(new Error('no')) });
    await begin(null);
    await waitFor(() => expect(done).toHaveBeenCalledWith('Couldn’t reach Stripe. Try again.'));
  });
});
