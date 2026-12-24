/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import { ActionSheetIOS } from 'react-native';

import { SAMPLE_RECIPES } from '@/data/sample';

import { expectAccessiblePressables } from '../../../test/a11y';
import { renderRoutes, resetMe } from '../../../test/render';
import { Finish } from './finish';

const post = jest.fn();
const open = (id: string) => {
  const recipe = SAMPLE_RECIPES.find((r) => r.id === id)!;
  const Page = () => <Finish recipe={recipe} onPost={post} onBack={() => undefined} />;
  return renderRoutes({ index: Page });
};
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  resetMe();
  post.mockClear();
});

it('shows everyone’s next to the original, and a new one lands there before it’s posted', async () => {
  await open('r-chicken');
  expect(await screen.findByLabelText(/^Sam Patel, /)).toBeOnTheScreen();
  expect(screen.getByText(/How did yours\sturn out/)).toBeOnTheScreen();
  expect(screen.getByText('The original')).toBeOnTheScreen();
  expectAccessiblePressables();

  jest
    .spyOn(ImagePicker, 'launchImageLibraryAsync')
    .mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///mine.jpg' }] } as never);
  // The second of iPhone's own choices: the library.
  jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation((_options, chosen) => chosen(1));
  await act(async () =>
    fireEvent.press(screen.getAllByRole('button', { name: 'Add your photo' })[0]),
  );
  expect(await screen.findByText('Just now')).toBeOnTheScreen();
  expect(post).not.toHaveBeenCalled();
  expect(button('Change photo')).toBeOnTheScreen();
  await fireEvent.press(button('Post'));
  expect(post).toHaveBeenCalledWith('file:///mine.jpg');
});

it('asks for the first one when there are none, and Skip counts without', async () => {
  await open('r-focaccia');
  expect(await screen.findByText(/Be the first to\sshow yours/)).toBeOnTheScreen();
  expect(screen.getByText(/Nobody has posted theirs yet/)).toBeOnTheScreen();
  await fireEvent.press(button('Skip'));
  expect(post).toHaveBeenCalledWith();
});
