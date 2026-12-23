/// <reference types="jest" />

import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { SAMPLE_RECIPES } from '@/data/sample';

import { SkipStill } from './skip-still';

const mockBoard = {
  url: 'https://image.mux.com/v/storyboard.jpg?token=1',
  tile_width: 100,
  tile_height: 178,
  tiles: [
    { start: 0, x: 0, y: 0 },
    { start: 2, x: 100, y: 0 },
  ],
};
jest.mock('@/data', () => ({ useStoryboard: () => ({ data: mockBoard }) }));
jest.mock('expo-image', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { Image: (props: object) => <View testID="picture" {...props} /> };
});

const recipe = SAMPLE_RECIPES[0];
const hidden = { includeHiddenElements: true };
const opacity = () => {
  const { style } = screen.getByTestId('skip-still', hidden).props;
  return StyleSheet.flatten(style).opacity;
};

it('covers a jump only with a still that is drawn: never an empty box', async () => {
  const view = await render(<SkipStill recipe={recipe} to={null} pictures />);
  // There before it's needed, unseen.
  const still = screen.getByTestId('picture', hidden);
  await view.rerender(<SkipStill recipe={recipe} to={2} pictures />);
  expect(opacity()).toBe(0);
  await fireEvent(still, 'display');
  await view.rerender(<SkipStill recipe={recipe} to={2.1} pictures />);
  expect(opacity()).toBe(1);
  await view.rerender(<SkipStill recipe={recipe} to={null} pictures />);
  await view.rerender(<SkipStill recipe={recipe} to={null} pictures />);
  expect(opacity()).toBe(0);
});
