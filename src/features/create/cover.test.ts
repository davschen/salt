/// <reference types="jest" />
import { source } from '@/data/source';

import { chooseCover } from './cover';
import { useDraft } from './draft-store';
import { choose } from './thumbnail';

const URI = 'file:///clip.mp4';
const frames = Array.from({ length: 20 }, (_, i) => ({ time: i, jpeg: `${i}` }));
const draft = () => useDraft.getState();

beforeEach(() => {
  draft().start({ uri: URI, duration: 20 });
  jest.spyOn(source, 'pickCover').mockResolvedValue([7, 8, 12, 2, 18, 15]);
});
afterEach(() => {
  jest.restoreAllMocks();
  draft().reset();
});

it('keeps four different picks, and shows the recipe by the best', async () => {
  await chooseCover(URI, frames, []);
  expect(draft()).toMatchObject({ coverPicks: [7, 12, 2, 18], coverAt: 7 });
});

it('leaves the one you chose alone when the picks come in later', async () => {
  choose(4.3, true);
  await chooseCover(URI, frames, []);
  expect(draft()).toMatchObject({ coverPicks: [7, 12, 2, 18], coverAt: 4.3, coverMine: true });
});

it('says so when there are none', async () => {
  jest.spyOn(source, 'pickCover').mockResolvedValue([]);
  await chooseCover(URI, frames, []);
  expect(draft()).toMatchObject({ coverPicks: [] });
});
