/// <reference types="jest" />

import { act, fireEvent, screen } from '@testing-library/react-native';

import { canWatch, useMe } from '@/data';
import { SAMPLE_COMMENTS, SAMPLE_RECIPES } from '@/data/sample';

import { renderRoutes, resetMe } from '../../test/render';
import { CommentsSheet } from './comments-sheet';

const ID = 'r-cake';
const cake = SAMPLE_RECIPES.find((r) => r.id === ID)!;
const BANNER = 'Subscribe to read responses from the creator';
const played = jest.fn();
const show = async (step?: { number: number; moment: number }) => {
  await renderRoutes({
    index: () => (
      <CommentsSheet recipeId={ID} step={step} onMoment={played} open onClose={() => {}} />
    ),
    'subscribe/[id]': () => null,
  });
  await screen.findByText(/paper-thin/);
};

beforeEach(() => {
  resetMe();
  played.mockClear();
});

it('says there’s an answer, and leaves its words to subscribers', async () => {
  expect(canWatch(cake, useMe.getState())).toBe(false);
  await show();
  expect(screen.getByText(`${cake.creator.name.split(' ')[0]} answered`)).toBeOnTheScreen();
  expect(screen.queryByText(/see your hand/)).toBeNull();
  // One banner, a bar in place of the words, and nothing else to press under it.
  expect(screen.getAllByRole('button', { name: BANNER })).toHaveLength(1);
  expect(screen.getByRole('button', { name: /answered\. For subscribers$/ })).toBeOnTheScreen();
  expect(screen.getAllByRole('button', { name: /^Reply to/ })).toHaveLength(1);
  // Its step plays its moment.
  await fireEvent.press(screen.getByRole('button', { name: 'Step 1, play it' }));
  expect(played).toHaveBeenCalledWith(8);
  // About the whole recipe anyone writes; answering on a step is for who can watch it.
  expect(screen.getByPlaceholderText('Add a comment')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: /^Reply to Theo/ }));
  expect(screen.queryByPlaceholderText('Add a reply')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Subscribe' }));
  expect(screen).toHavePathname(`/subscribe/${cake.creator.id}`);
});

it('has one banner for two locked answers, which opens Subscribe', async () => {
  const more = { ...SAMPLE_COMMENTS[ID][1], id: 'm7' };
  SAMPLE_COMMENTS[ID].push(more);
  await show({ number: 1, moment: 9 });
  expect(screen.getAllByRole('button', { name: /answered\. For subscribers$/ })).toHaveLength(2);
  expect(screen.getByText('Subscribers can ask and answer about a step')).toBeOnTheScreen();
  SAMPLE_COMMENTS[ID].pop();
  await fireEvent.press(screen.getByRole('button', { name: BANNER }));
  expect(screen).toHavePathname(`/subscribe/${cake.creator.id}`);
});

it('has no banner when nothing here is locked, but still says who can write', async () => {
  const [answer] = SAMPLE_COMMENTS[ID].splice(1, 1);
  await show({ number: 1, moment: 9 });
  expect(screen.queryByRole('button', { name: BANNER })).toBeNull();
  expect(screen.getByRole('button', { name: 'Subscribe' })).toBeOnTheScreen();
  SAMPLE_COMMENTS[ID].splice(1, 0, answer);
});

it('shows one step’s, and keeps the moment with what you write', async () => {
  await act(() => useMe.setState({ subscriptions: [cake.creator.id] }));
  await show({ number: 1, moment: 9 });
  expect(screen.getByText('2 comments on step 1')).toBeOnTheScreen();
  expect(screen.getByText(/see your hand/)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: BANNER })).toBeNull();
  await fireEvent.changeText(screen.getByPlaceholderText('Ask, or share a tip'), 'Like silk');
  await fireEvent.press(screen.getByRole('button', { name: 'Post' }));
  expect(await screen.findByText('Like silk')).toBeOnTheScreen();
  expect(SAMPLE_COMMENTS[ID].at(-1)).toMatchObject({ moment: 9, text: 'Like silk' });
});
