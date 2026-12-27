/// <reference types="jest" />

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import * as sample from '@/data/recipes';
import { CodeFirst, useMe, type PayoutSession } from '@/data';
import { usePayoutsFlow } from '@/lib/payouts-flow';
import { ToastHost } from '@/ui';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { PayoutsFlow } from './payouts-flow';
import { PayoutsScreen } from './payouts-screen';

// Stripe's own part is a web page in a native window: here, a button for each way it can end.
jest.mock('./stripe-parts', () => {
  const { Pressable: Way } = jest.requireActual('react-native');
  return {
    StripeSignUp: (p: { onExit: () => void; onFail: (why: string) => void }) => (
      <>
        <Way accessibilityRole="button" accessibilityLabel="Finish" onPress={p.onExit} />
        <Way accessibilityLabel="Break" onPress={() => p.onFail('offline')} />
      </>
    ),
    StripePayouts: (p: { onFail: (why: string) => void }) => (
      <Way accessibilityLabel="Break payouts" onPress={() => p.onFail('offline')} />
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

  it('asks only for what Stripe still needs once they are set up', async () => {
    useMe.setState({
      ...{ payoutsReady: true, payoutsMissing: ['a bank account'] },
      checkPayouts: async () => {
        useMe.setState({ payoutsMissing: [] });
        return true;
      },
    });
    jest.spyOn(sample, 'payoutSession').mockResolvedValue({ secret: 's', key: 'k' });
    await renderRoutes({ index: Flow });
    await act(() => usePayoutsFlow.getState().start(done));
    expect(await screen.findByText('A bank account')).toBeOnTheScreen();
    expect(screen.queryByText(/SSN/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Finish' }));
    expect(await screen.findByText('Stripe has what it needs')).toBeOnTheScreen();
  });
});

it('shows payouts and the bank account, and tries again when Stripe can’t be reached', async () => {
  const session = jest.spyOn(sample, 'payoutSession').mockResolvedValue(null);
  await renderRoutes({ index: PayoutsScreen });
  await screen.findByText('Couldn’t reach Stripe.');
  session.mockResolvedValue({ secret: 's', key: 'k' });
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  await fireEvent.press(await screen.findByLabelText('Break payouts'));
  expect(session).toHaveBeenLastCalledWith(true);
  expect(await screen.findByText('Couldn’t reach Stripe.')).toBeOnTheScreen();
});

describe('A new code before your bank', () => {
  const { sendCode, verifyCode } = useMe.getState();
  afterEach(() => useMe.setState({ sendCode, verifyCode }));

  it('sends one to your own address, and opens Stripe’s page once it’s right', async () => {
    const send = jest.fn(async () => {});
    const verify = jest.fn(async (_: string, code: string) => {
      if (code !== '12345678') throw new Error('wrong');
    });
    useMe.setState({ sendCode: send, verifyCode: verify });
    const session = jest
      .spyOn(sample, 'payoutSession')
      .mockRejectedValueOnce(new CodeFirst('me@example.com'))
      .mockResolvedValue({ secret: 's', key: 'k' });
    await renderRoutes({ index: PayoutsScreen });
    const field = await screen.findByLabelText('Code');
    expectAccessiblePressables();
    expect(send).toHaveBeenCalledWith('me@example.com');
    await fireEvent.changeText(field, '00000000');
    expect(await screen.findByText(/That code is wrong/)).toBeOnTheScreen();
    expect(session).toHaveBeenCalledTimes(1);
    await fireEvent.changeText(field, '12345678');
    expect(await screen.findByLabelText('Break payouts')).toBeOnTheScreen();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('takes the last code when one was sent less than a minute ago', async () => {
    const send = async () => {
      throw Object.assign(new Error('wait'), { code: 'over_email_send_rate_limit' });
    };
    useMe.setState({ sendCode: send });
    jest.spyOn(sample, 'payoutSession').mockRejectedValue(new CodeFirst('me@example.com'));
    await renderRoutes({ index: PayoutsScreen });
    await screen.findByLabelText('Code');
    expect(screen.queryByText(/couldn’t send/)).toBeNull();
    await fireEvent.press(screen.getByText('Send a new code'));
    expect(await screen.findByText('You can get a new code in a minute')).toBeOnTheScreen();
  });
});
