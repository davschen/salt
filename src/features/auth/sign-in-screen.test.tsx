/// <reference types="jest" />

import { fireEvent, screen } from '@testing-library/react-native';
import { testRouter } from 'expo-router/testing-library';

import { useMe } from '@/data';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { SignInScreen } from './sign-in-screen';

jest.mock('lucide-react-native', () => ({ X: () => null }));

const routes = {
  index: () => null,
  'sign-in': SignInScreen,
};

async function openSignIn() {
  await renderRoutes(routes, '/');
  await testRouter.push('/sign-in');
}

function nameField() {
  return screen.getByPlaceholderText('What should we call you?');
}

function emailField() {
  return screen.getByPlaceholderText('you@example.com');
}

beforeEach(resetMe);

describe('Sign in', () => {
  it('asks for a name first while Continue is disabled', async () => {
    await openSignIn();

    const button = screen.getByRole('button', { name: 'Continue' });
    expect(button).toBeDisabled();

    await fireEvent.press(button);
    expect(await screen.findByText('Add your name first')).toBeOnTheScreen();
  });

  it('then asks for an email', async () => {
    await openSignIn();
    await fireEvent.changeText(nameField(), 'Ada Lovelace');

    const button = screen.getByRole('button', { name: 'Continue' });
    expect(button).toBeDisabled();

    await fireEvent.press(button);
    expect(await screen.findByText('Add your email first')).toBeOnTheScreen();
  });

  it('signs in with the name and goes back', async () => {
    await openSignIn();
    await fireEvent.changeText(nameField(), 'Ada Lovelace');
    await fireEvent.changeText(emailField(), 'ada@example.com');

    const button = screen.getByRole('button', { name: 'Continue' });
    expect(button).toBeEnabled();

    await fireEvent.press(button);

    // Second step: the emailed code.
    expect(await screen.findByText('We sent a code to ada@example.com.')).toBeOnTheScreen();
    const signIn = screen.getByRole('button', { name: 'Sign in' });
    expect(signIn).toBeDisabled();
    await fireEvent.press(signIn);
    expect(await screen.findByText('Add the code from your email')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByPlaceholderText('From your email'), '123456');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));

    expect(screen).toHavePathname('/');
    expect(useMe.getState().signedIn).toBe(true);
    expect(useMe.getState().name).toBe('Ada Lovelace');
  });

  it('closes without signing in', async () => {
    await openSignIn();

    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));

    expect(screen).toHavePathname('/');
    expect(useMe.getState().name).toBe('You');
  });
});

describe('Sign in accessibility', () => {
  it('labels every pressable and reports Continue disabled', async () => {
    await openSignIn();

    expectAccessiblePressables();
    expect(screen.getByRole('button', { name: 'Close' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    expect(screen.getByText('Name *')).toBeOnTheScreen();
    expect(screen.getByText('Email *')).toBeOnTheScreen();
  });

  it('labels every pressable after the missing-name message', async () => {
    await openSignIn();
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByText('Add your name first');

    expectAccessiblePressables();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  });

  it('reports Continue enabled once the form is complete', async () => {
    await openSignIn();
    await fireEvent.changeText(nameField(), 'Ada Lovelace');
    await fireEvent.changeText(emailField(), 'ada@example.com');

    expectAccessiblePressables();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
  });
});

describe('Sign in edge cases', () => {
  it('does not accept a name that is only spaces', async () => {
    await openSignIn();
    await fireEvent.changeText(nameField(), '   ');
    await fireEvent.changeText(emailField(), 'ada@example.com');

    const button = screen.getByRole('button', { name: 'Continue' });
    expect(button).toBeDisabled();

    await fireEvent.press(button);
    expect(await screen.findByText('Add your name first')).toBeOnTheScreen();
  });

  it('does not accept an email without an @', async () => {
    await openSignIn();
    await fireEvent.changeText(nameField(), 'Ada Lovelace');
    await fireEvent.changeText(emailField(), 'ada.example.com');

    const button = screen.getByRole('button', { name: 'Continue' });
    expect(button).toBeDisabled();

    await fireEvent.press(button);
    expect(await screen.findByText('Add your email first')).toBeOnTheScreen();
  });

  it('trims a long name before signing in', async () => {
    await openSignIn();
    const longName = `  ${'Ada Lovelace '.repeat(8).trim()}  `;
    await fireEvent.changeText(nameField(), longName);
    await fireEvent.changeText(emailField(), 'ada@example.com');

    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await fireEvent.changeText(await screen.findByPlaceholderText('From your email'), '123456');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));

    expect(useMe.getState().name).toBe(longName.trim());
  });
});
