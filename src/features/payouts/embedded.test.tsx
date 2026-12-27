/// <reference types="jest" />

import { act, render, screen } from '@testing-library/react-native';
import { initStripe } from '@stripe/stripe-react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import EmbeddedPayouts from './embedded-payouts';
import EmbeddedSignUp from './embedded-sign-up';

jest.mock('@stripe/stripe-react-native', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    initStripe: jest.fn(),
    loadConnectAndInitialize: jest.fn(() => ({})),
    ConnectComponentsProvider: ({ children }: { children: unknown }) => children,
    ConnectPayouts: () => <Text>Payouts</Text>,
  };
});
jest.mock('./embedded-component', () => {
  const { Text } = jest.requireActual('react-native');
  return { EmbeddedComponent: () => <Text>Sign-up</Text> };
});
const init = jest.mocked(initStripe);
const session = { secret: 's', key: 'pk_test' };
const at = {
  frame: { x: 0, y: 0, width: 393, height: 852 },
  insets: { top: 59, right: 0, bottom: 34, left: 0 },
};
const nothing = () => {};
const props = {
  ...{ session, open: true, onUp: nothing, onBegun: nothing },
  ...{ onGone: nothing, onExit: nothing, onClose: nothing, onFail: nothing, checking: false },
};

it.each([
  ['Sign-up', EmbeddedSignUp],
  ['Payouts', EmbeddedPayouts],
])('gives the phone Stripe’s key before %s shows, for the bank’s sheet', async (name, Part) => {
  let ready = () => {};
  init.mockReturnValue(new Promise<void>((done) => (ready = done)));
  await render(
    <SafeAreaProvider initialMetrics={at}>
      <Part {...props} />
    </SafeAreaProvider>,
  );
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
