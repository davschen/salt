/// <reference types="jest" />
import { messages, type Waiting } from '../../supabase/functions/_shared/push';

const news = (of: Partial<Waiting>): Waiting => ({
  ...{ person: 'p', kind: 'recipe', name: 'Maria', title: 'Soup', recipeId: 'r', commentId: null },
  ...{ text: null, step: null, amount: null, tokens: ['phone'] },
  ...of,
});
const said = (...some: Partial<Waiting>[]) =>
  messages(some.map(news)).map((m) => [m.to, m.title, m.body]);

it('says each kind in its own words, and where it opens', () => {
  expect(
    said(
      {},
      { kind: 'reply', name: 'Theo', text: 'Ten minutes.', commentId: 'c' },
      { kind: 'reply', name: 'Maria', commentId: 'c' },
      { kind: 'comment', name: 'Ana', text: 'How hot?', step: 3, commentId: 'c' },
      { kind: 'comment', name: 'Ana', text: 'So good', commentId: 'c' },
      { kind: 'payout', name: null, amount: 128 },
      { kind: 'payout', name: null, amount: 182.4 },
    ),
  ).toEqual([
    ['phone', 'Maria', 'New recipe: Soup'],
    ['phone', 'Theo replied to you', 'Ten minutes.'],
    ['phone', 'Maria answered you', 'Subscribe to read it: Soup'],
    ['phone', 'Ana asked about step 3', 'How hot?'],
    ['phone', 'Ana wrote about your recipe', 'So good'],
    ['phone', '$128 is on its way to your bank', 'It usually takes 2 days.'],
    ['phone', '$182.40 is on its way to your bank', 'It usually takes 2 days.'],
  ]);
  expect(messages([news({ kind: 'reply', commentId: 'c' })])[0].data).toEqual({
    ...{ kind: 'reply', recipeId: 'r', commentId: 'c' },
  });
});

it('puts several subscribers in one message, on every phone, and skips who has none', () => {
  const fan = (name: string, person = 'p') => ({ kind: 'subscriber' as const, name, person });
  const phones = { tokens: ['one', 'two'] };
  expect(said({ ...fan('Ana'), ...phones }, { ...fan('Dev'), ...phones }, fan('Kai', 'q'))).toEqual(
    [
      ['one', '2 new subscribers', 'Ana and Dev'],
      ['two', '2 new subscribers', 'Ana and Dev'],
      ['phone', 'New subscriber', 'Kai subscribed to you'],
    ],
  );
  expect(said({ tokens: null })).toEqual([]);
});
