/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';
import { testRouter } from 'expo-router/testing-library';

import { useMe } from '@/data';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { AskName } from './ask-name';
import { SignInScreen } from './sign-in-screen';

const real = useMe.getState();
const routes = { index: AskName, 'sign-in': SignInScreen, 'creator/[id]': () => null };

async function openSignIn() {
  await renderRoutes(routes, '/');
  await testRouter.push('/sign-in');
}
const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.press(button(name));
const type = (placeholder: string, value: string) =>
  fireEvent.changeText(screen.getByPlaceholderText(placeholder), value);
async function toCode() {
  await openSignIn();
  await type('you@example.com', ' ada@example.com ');
  await press('Continue');
  await screen.findByLabelText('We sent a code to ada@example.com.');
}
/** Somebody who has a name already. */
const returning = async () => useMe.setState({ signedIn: true, named: true, name: 'Ada' });

beforeEach(() => {
  resetMe();
  useMe.setState({ signedIn: false, named: true });
});
afterEach(() =>
  useMe.setState({
    ...{ sendCode: real.sendCode, verifyCode: real.verifyCode, updateProfile: real.updateProfile },
  }),
);

it('lets somebody who has been here in with their email and the code, nothing else', async () => {
  const verifyCode = jest.fn(returning);
  useMe.setState({ verifyCode });
  await openSignIn();
  expect(screen.queryByText(/join|sign up/i)).toBeNull();
  expect(button('Continue')).toBeDisabled();
  await press('Continue');
  expect(screen.getByLabelText('Add your email first')).toBeOnTheScreen();
  expectAccessiblePressables();

  await type('you@example.com', 'ada@example.com');
  await press('Continue');
  await screen.findByLabelText('We sent a code to ada@example.com.');
  expectAccessiblePressables();
  await type('From your email', '2735184');
  expect(verifyCode).not.toHaveBeenCalled();
  // All of it: no button needed.
  await type('From your email', '27351846');
  expect(verifyCode).toHaveBeenCalledWith('ada@example.com', '27351846');
  expect(screen).toHavePathname('/');
  expect(useMe.getState().name).toBe('Ada');
});

it('asks somebody new what to call them', async () => {
  await toCode();
  await type('From your email', '27351846');
  expect(await screen.findByText('What should\nwe call you?')).toBeOnTheScreen();
  // No way past it.
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  await type('Your name', '   ');
  await press('Start cooking');
  expect(screen.getByLabelText('Add your name first')).toBeOnTheScreen();
  await type('Your name', ' Ada Lovelace ');
  await press('Start cooking');
  expect(useMe.getState()).toMatchObject({ signedIn: true, named: true, name: 'Ada Lovelace' });
  expect(screen).toHavePathname('/');
});

it('takes somebody new who paid on a creator’s web page to that creator', async () => {
  useMe.setState({
    verifyCode: async () =>
      useMe.setState({ signedIn: true, named: false, subscriptions: ['c-maria'] }),
  });
  await toCode();
  await type('From your email', '27351846');
  await type('Your name', 'Ada');
  await press('Start cooking');
  expect(screen).toHavePathname('/creator/c-maria');
});

it('asks again when they closed the app before giving it', async () => {
  useMe.setState({ signedIn: true, named: false });
  await renderRoutes(routes, '/');
  expect(await screen.findByText('What should\nwe call you?')).toBeOnTheScreen();
  expect(screen).toHavePathname('/sign-in');
});

it('says a code is wrong, sends a new one, and changes the email', async () => {
  const sendCode = jest.fn(async () => {});
  useMe.setState({ sendCode, verifyCode: () => Promise.reject(new Error('expired')) });
  await toCode();
  await type('From your email', '11111111');
  expect(
    await screen.findByLabelText('That code is wrong or too old. Check it, or send a new one'),
  ).toBeOnTheScreen();
  await press('Send a new code');
  expect(sendCode).toHaveBeenCalledTimes(2);
  expect(await screen.findByLabelText('We sent a new one')).toBeOnTheScreen();
  expect(screen.getByPlaceholderText('From your email').props.value).toBe('');

  sendCode.mockRejectedValueOnce({ code: 'over_email_send_rate_limit' } as never);
  await press('Send a new code');
  expect(await screen.findByLabelText('You can get a new code in a minute')).toBeOnTheScreen();

  await press('Change email');
  expect(screen.getByPlaceholderText('you@example.com').props.value).toBe(' ada@example.com ');
  // The same one again so soon: the code that's there still works.
  sendCode.mockRejectedValueOnce({ code: 'over_email_send_rate_limit' } as never);
  await press('Continue');
  expect(await screen.findByPlaceholderText('From your email')).toBeOnTheScreen();
});

it('says it when there’s no connection, and closes', async () => {
  useMe.setState({ sendCode: () => Promise.reject(new Error('Network request failed')) });
  await openSignIn();
  await type('you@example.com', 'ada@example.com');
  await press('Continue');
  expect(await screen.findByLabelText(/^Couldn’t reach Salt/)).toBeOnTheScreen();
  await act(async () => {});
  await press('Close');
  expect(screen).toHavePathname('/');
  expect(useMe.getState().signedIn).toBe(false);
});
