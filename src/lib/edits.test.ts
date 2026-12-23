/// <reference types="jest" />
import * as data from '@/data';
import { useDraft } from '@/features/create/draft-store';

import { useDrafts } from './drafts';
import { published, sendDrafts } from './edits';
import { newStep } from './steps';

jest.mock('@/data', () => ({
  ...jest.requireActual('@/data'),
  ...{ keepEdits: jest.fn(async () => undefined), forgetEdits: jest.fn(async () => undefined) },
}));
const kept = data.keepEdits as jest.Mock;

const step = newStep(0, { text: 'Chop' });
const draft = {
  ...{ id: 'd1', owner: 'me', savedAt: 5, duration: 9, hue: 0, intro: false, steps: [step] },
  ...{ title: 'Soup', description: '', serves: 2, access: 'free' as const },
};

beforeEach(() => {
  kept.mockClear();
  data.useMe.setState({ id: 'me', owner: false });
  useDrafts.setState({ drafts: [draft, { ...draft, id: 'd2', owner: 'someone' }] });
});

it('sends only the owner’s own drafts, each change once, saying when Salt’s version is missing', async () => {
  await sendDrafts();
  expect(kept).not.toHaveBeenCalled();
  data.useMe.setState({ owner: true });
  await sendDrafts();
  await sendDrafts();
  expect(kept).toHaveBeenCalledTimes(1);
  expect(kept.mock.calls[0][0]).toBe('d1');
  expect(kept.mock.calls[0][1]).toMatchObject({ first: null, now: { title: 'Soup' } });
  published(draft)('r1');
  expect(kept).toHaveBeenLastCalledWith('post-r1', expect.anything(), 'r1');
});

it('notes what you do to the steps, only beside Salt’s own version', () => {
  const d = useDraft.getState;
  d().start({ duration: 60, hue: 0 });
  d().split(20);
  expect(d().did).toEqual([]);
  useDraft.setState({
    first: { title: '', description: '', intro: true, steps: [], leftover: [] },
  });
  const [one, two] = d().steps.map((s) => s.id);
  d().move(two, 25);
  d().move(two, 30);
  d().merge(1, 0);
  expect(d().did).toEqual([
    { did: 'move', id: two, to: 30 },
    { did: 'merge', ids: [two, one] },
  ]);
});
