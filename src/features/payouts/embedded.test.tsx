/// <reference types="jest" />

import { act, render, screen } from '@testing-library/react-native';
import { initStripe } from '@stripe/stripe-react-native';

import EmbeddedPayouts from './embedded-payouts';
import EmbeddedSignUp from './embedded-sign-up';

jest.mock('@stripe/stripe-react-native', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    initStripe: jest.fn(),
    loadConnectAndInitialize: jest.fn(() => ({})),
    ConnectComponentsProvider: ({ children }: { children: unknown }) => children,
    ConnectAccountOnboarding: () => <Text>Sign-up</Text>,
    ConnectPayouts: () => <Text>Payouts</Text>,
  };
});
const init = jest.mocked(initStripe);
const session = { secret: 's', key: 'pk_test' };

it.each([
  ['Sign-up', EmbeddedSignUp],
  ['Payouts', EmbeddedPayouts],
])('gives the phone Stripe’s key before %s shows, for the bank’s sheet', async (name, Part) => {
  let ready = () => {};
  init.mockReturnValue(new Promise<void>((done) => (ready = done)));
  await render(<Part session={session} onExit={() => {}} onFail={() => {}} />);
  expect(init).toHaveBeenLastCalledWith(expect.objectContaining({ publishableKey: 'pk_test' }));
  expect(screen.queryByText(name)).toBeNull();
  await act(async () => ready());
  expect(screen.getByText(name)).toBeOnTheScreen();
});

it('says so when that fails', async () => {
  init.mockRejectedValue(new Error('no key'));
  const onFail = jest.fn();
  await render(<EmbeddedPayouts session={session} onFail={onFail} />);
  expect(onFail).toHaveBeenCalledWith(expect.stringContaining('no key'));
});
