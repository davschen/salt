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
import type { StripeSignUpProps } from './stripe-parts';

// Stripe's own part is a web page in a native window: here, a button for each way it can end.
/** The window is there, and Stripe's page in it begins. */
let mockUp = () => {};
jest.mock('./stripe-parts', () => {
  const { useEffect } = jest.requireActual('react');
  const { Pressable: Way, Text: Words } = jest.requireActual('react-native');
  return {
    StripeSignUp: function SignUp(p: StripeSignUpProps) {
      const { onUp, onBegun, onGone, open } = p;
      mockUp = () => (onUp(), onBegun());
      useEffect(() => {
        if (!open) onGone();
      }, [open, onGone]);
      return (
        <>
          <Way accessibilityRole="button" accessibilityLabel="Finish" onPress={p.onExit} />
          <Way accessibilityRole="button" accessibilityLabel="Close" onPress={p.onClose} />
          {p.checking ? <Words>In the window: checking</Words> : null}
          <Way
            accessibilityRole="button"
            accessibilityLabel="Break"
            onPress={() => p.onFail('offline')}
          />
        </>
      );
    },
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

/** Stripe still wants something. */
const wants = async () => {
  useMe.setState({ payoutsReady: false, payoutsMissing: ['your address'] });
  return false;
};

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
    const page = jest.fn(async () => {});
    useMe.setState({ setUpPayouts: page, checkPayouts: wants });
    await begin(null);
    await waitFor(() =>
      expect(done).toHaveBeenCalledWith('Not finished yet. You can carry on where you left off.'),
    );
    expect(page).toHaveBeenCalledTimes(1);
  });

  it('falls back when Stripe’s part breaks', async () => {
    const page = jest.fn(async () => {});
    useMe.setState({ setUpPayouts: page });
    await begin({ secret: 's', key: 'k' });
    await fireEvent.press(await screen.findByLabelText('Break'));
    await waitFor(() => expect(page).toHaveBeenCalled());
  });

  it('opens Stripe’s own page when the window hasn’t come up after 8 seconds, and a new try starts clean', async () => {
    jest.useFakeTimers();
    const page = jest.fn(async () => {});
    useMe.setState({ setUpPayouts: page, checkPayouts: wants });
    await begin({ secret: 's', key: 'k' });
    await screen.findByRole('button', { name: 'Finish' });
    await act(() => jest.advanceTimersByTimeAsync(7900));
    expect(page).not.toHaveBeenCalled();
    await act(() => jest.advanceTimersByTimeAsync(200));
    expect(page).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Finish' })).toBeNull();
    await act(() => jest.advanceTimersByTimeAsync(1100));
    expect(done).toHaveBeenCalledTimes(1);

    await act(() => usePayoutsFlow.getState().start(done));
    await fireEvent.press(await screen.findByRole('button', { name: 'Continue' }));
    await screen.findByRole('button', { name: 'Finish' });
    await act(() => mockUp());
    await act(() => jest.advanceTimersByTimeAsync(20_000));
    expect(page).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('opens nothing when the sheet was pulled away while it was getting ready', async () => {
    let ready = (_: PayoutSession) => {};
    jest
      .spyOn(sample, 'payoutSession')
      .mockReturnValue(new Promise<PayoutSession>((next) => (ready = next)));
    await renderRoutes({ index: Flow });
    await act(() => usePayoutsFlow.getState().start(done));
    await fireEvent.press(await screen.findByRole('button', { name: 'Continue' }));
    await act(() => usePayoutsFlow.getState().close());
    await act(async () => ready({ secret: 's', key: 'k' }));
    expect(screen.queryByRole('button', { name: 'Finish' })).toBeNull();
  });

  describe('until it’s known how it went', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());
    const pass = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
    const start = async (looks: (() => Promise<boolean>)[]) => {
      const check = jest.fn(() => (looks.length > 1 ? looks.shift()! : looks[0])());
      useMe.setState({ checkPayouts: check });
      await begin({ secret: 's', key: 'k' });
      await screen.findByRole('button', { name: 'Finish' });
      await act(() => mockUp());
      return check;
    };
    const no = async () => false;
    const yes = async () => {
      useMe.setState({ payoutsReady: true, payoutsMissing: [] });
      return true;
    };

    it('keeps the window up, looking every second, and closes it once payouts work', async () => {
      const check = await start([no, no, yes]);
      await fireEvent.press(screen.getByRole('button', { name: 'Finish' }));
      expect(screen.getByText('In the window: checking')).toBeOnTheScreen();
      await pass(1500);
      expect(check).toHaveBeenCalledTimes(2);
      expect(done).not.toHaveBeenCalled();
      await pass(600);
      expect(screen.queryByText('In the window: checking')).toBeNull();
      expect(done).toHaveBeenCalledWith('');
    });

    it('closes at once when they closed it halfway', async () => {
      const check = await start([wants]);
      await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
      await pass(10);
      expect(check).toHaveBeenCalledTimes(1);
      expect(done).toHaveBeenCalledWith(expect.stringMatching(/^Not finished yet/));
    });

    it('looks twice before it says that something is missing after Stripe’s last step', async () => {
      await start([wants, yes]);
      await fireEvent.press(screen.getByRole('button', { name: 'Finish' }));
      await pass(1100);
      expect(done).toHaveBeenCalledTimes(1);
      expect(done).toHaveBeenCalledWith('');
    });

    it('says that Stripe is still checking after ten seconds', async () => {
      await start([no]);
      await fireEvent.press(screen.getByRole('button', { name: 'Finish' }));
      await pass(9500);
      expect(done).not.toHaveBeenCalled();
      await pass(1500);
      expect(done).toHaveBeenCalledWith(expect.stringMatching(/^Stripe is still checking/));
    });

    it('lets them close it while it looks, and still says how it went', async () => {
      await start([no, no, yes]);
      await fireEvent.press(screen.getByRole('button', { name: 'Finish' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
      await pass(10);
      expect(screen.queryByText('In the window: checking')).toBeNull();
      await pass(2100);
      expect(done).toHaveBeenCalledWith('');
    });

    it('shows it on the sheet after Stripe’s own page', async () => {
      useMe.setState({ setUpPayouts: async () => {}, checkPayouts: no });
      await begin(null);
      expect(await screen.findByText('Checking with Stripe')).toBeOnTheScreen();
    });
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
