/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { Pressable } from 'react-native';

import * as Clipboard from 'expo-clipboard';

import { useMe } from '@/data';
import { SAMPLE_RECIPES } from '@/data/sample';
import { useSignedIn } from '@/lib/use-signed-in';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { SignInScreen } from './sign-in-screen';
import { WelcomeScreen } from './welcome-screen';

jest.mock('expo-clipboard', () => ({ getUrlAsync: jest.fn(async () => null) }));
const copied = jest.mocked(Clipboard.getUrlAsync);
jest.mock('@/lib/creator-link', () => ({
  creatorPage: jest.fn(async (url: string) => (url.endsWith('/maria') ? '/creator/c-maria' : null)),
}));

const recipe = SAMPLE_RECIPES[1];
const saved = jest.fn();
const Here = ({ id }: { id?: string }) => {
  const guard = useSignedIn(id);
  return <Pressable accessibilityRole="button" accessibilityLabel="Save" onPress={guard(saved)} />;
};
const open = async (id?: string) => {
  await renderRoutes(
    {
      _layout: () => <Stack />,
      index: () => <Here id={id} />,
      welcome: WelcomeScreen,
      'sign-in': SignInScreen,
      'recipe/[id]': () => null,
    },
    '/',
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
};
const press = (name: string | RegExp) =>
  act(async () => void (await fireEvent.press(screen.getAllByRole('button', { name })[0])));

beforeEach(() => {
  resetMe();
  useMe.setState({ signedIn: false });
});

it('shows the recipe they were on, and after signing in they are back where they were', async () => {
  await open(recipe.id);
  expect(screen).toHavePathname('/welcome');
  expect(await screen.findByText(`${recipe.title} · ${recipe.creator.name}`)).toBeOnTheScreen();
  expect(screen.getByText('Cook\nwith Salt')).toBeOnTheScreen();
  expectAccessiblePressables();
  await press('Continue with email');
  expect(screen).toHavePathname('/sign-in');
  useMe.setState({ verifyCode: async () => useMe.setState({ signedIn: true }) });
  await fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'a@b.co');
  await press('Continue');
  await fireEvent.changeText(await screen.findByPlaceholderText('From your email'), '123456');
  await act(async () => {});
  expect(screen).toHavePathname('/');
});

it('else shows the first free one on Home, which opens', async () => {
  await open();
  const free = SAMPLE_RECIPES.filter((r) => r.pick).find((r) => r.access === 'free')!;
  await screen.findByRole('button', { name: `Open ${free.title}` });
  await press(`Open ${free.title}`);
  expect(screen).toHavePathname(`/recipe/${free.id}`);
});

it('goes away with its ✕', async () => {
  await open();
  await press('Close');
  expect(screen).toHavePathname('/');
  expect(saved).not.toHaveBeenCalled();
});

const greet = async () => {
  await renderRoutes(
    {
      _layout: () => <Stack />,
      index: () => null,
      welcome: WelcomeScreen,
      'creator/[id]': () => null,
    },
    '/',
  );
  await act(async () => router.push('/welcome?link=1'));
  expect(screen.getByText(/You came from a creator’s page/)).toBeOnTheScreen();
};

it('from a creator’s link: Continue opens their page, with Home behind it', async () => {
  copied.mockResolvedValueOnce('https://cookwithsalt.com/maria');
  await greet();
  expectAccessiblePressables();
  await press('Continue');
  expect(screen).toHavePathname('/creator/c-maria');
  await act(async () => router.back());
  expect(screen).toHavePathname('/');
});

it('from a link: anything else copied, or a no, is Home', async () => {
  copied.mockResolvedValueOnce('https://example.com/maria-not');
  await greet();
  await press('Continue');
  expect(screen).toHavePathname('/');
});

it('from a link: Not now is Home, and nothing is read', async () => {
  copied.mockClear();
  await greet();
  await press('Not now');
  expect(screen).toHavePathname('/');
  expect(copied).not.toHaveBeenCalled();
});
