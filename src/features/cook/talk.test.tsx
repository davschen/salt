/// <reference types="jest" />

import { fireEvent, render, screen } from '@testing-library/react-native';

import type { Comment } from '@/data';

import { shownOf, Talk } from './talk';

const DANA = 'dana';
const said = (id: string, hour: number, text: string, more: Partial<Comment> = {}): Comment => ({
  ...{ id, name: 'Mina Kim', userId: 'mina', text, step: 5 },
  ...{ at: new Date(2026, 11, 24, hour).toISOString(), ...more },
});
const question = said('q', 9, 'Does the fridge temperature matter?');
const tip = said('t', 12, 'A plate works too.', { userId: 'theo', name: 'Theo' });
const answer = said('a', 10, 'Keep it cold.', { userId: DANA, name: 'Dana', replyTo: 'q' });

it('shows the creator’s newest answer, else the newest', () => {
  expect(shownOf([], DANA, false).comment).toBeUndefined();
  expect(shownOf([question, tip], DANA, false)).toEqual({ comment: tip, answer: false });
  expect(shownOf([question, answer, tip], DANA, false).comment).toBe(answer);
  const locked: Comment = { ...answer, userId: undefined, text: '', locked: true };
  expect(shownOf([question, locked, tip], DANA, false).comment).toBe(locked);
});

it('shows its creator the newest question they haven’t answered', () => {
  expect(shownOf([question, tip], DANA, true)).toEqual({ comment: question, answer: true });
  expect(shownOf([question, answer, tip], DANA, true)).toEqual({ comment: tip, answer: false });
});

const [open, subscribe] = [jest.fn(), jest.fn()];
const draw = (comments: Comment[], more: { mine?: boolean; mayWrite?: boolean } = {}) =>
  render(
    <Talk
      {...{ comments, creatorId: DANA, mine: false, mayWrite: true, ...more }}
      onOpen={open}
      onSubscribe={subscribe}
    />,
  );
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
beforeEach(() => jest.clearAllMocks());

it('is only a way to ask while nobody has', async () => {
  await draw([]);
  expect(screen.getByText('Comments')).toBeTruthy();
  await press('Ask about this step');
  expect(open).toHaveBeenCalledWith('new');
  expect(screen.getAllByRole('button')).toHaveLength(1);
});

it('says who asked or answered, and opens the talk', async () => {
  await draw([question]);
  expect(screen.getByText('1 comment')).toBeTruthy();
  expect(screen.getByText('Mina asked')).toBeTruthy();
  await screen.rerender(
    <Talk
      {...{ comments: [question, answer], creatorId: DANA, mine: false, mayWrite: true }}
      onOpen={open}
      onSubscribe={subscribe}
    />,
  );
  await press('Dana answered. Keep it cold.');
  expect(open).toHaveBeenCalledWith();
});

it('keeps a locked answer’s words out, with a way to subscribe', async () => {
  await draw([question, { ...answer, text: '', locked: true }], { mayWrite: false });
  expect(screen.getByRole('button', { name: 'Dana answered. Subscribe to read it' })).toBeTruthy();
  expect(screen.queryByText('Ask about this step')).toBeNull();
  await press('Subscribe');
  expect(subscribe).toHaveBeenCalled();
});

it('lets its creator answer from here', async () => {
  await draw([question, tip], { mine: true });
  expect(screen.getByRole('button', { name: 'Add a tip' })).toBeTruthy();
  await press('Answer');
  expect(open).toHaveBeenCalledWith({ answer: 'q' });
});
