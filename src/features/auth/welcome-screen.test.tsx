/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { Pressable } from 'react-native';

import { useMe } from '@/data';
import { SAMPLE_RECIPES } from '@/data/sample';
import { useSignedIn } from '@/lib/use-signed-in';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { SignInScreen } from './sign-in-screen';
import { WelcomeScreen } from './welcome-screen';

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
  expect(screen.getByText('Cook\nwith salt')).toBeOnTheScreen();
  expectAccessiblePressables();
  await press('Continue with email');
  expect(screen).toHavePathname('/sign-in');
  useMe.setState({ verifyCode: async () => useMe.setState({ signedIn: true }) });
  await fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'a@b.co');
  await press('Continue');
  await fireEvent.changeText(await screen.findByPlaceholderText('From your email'), '12345678');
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
