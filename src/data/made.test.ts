/// <reference types="jest" />
import { ImageManipulator } from 'expo-image-manipulator';

import { queryClient } from './cache';
import { postPhoto, usePendingPhotos } from './made';
import { useMe } from './me';
import { SAMPLE_COOKS, SAMPLE_RECIPES } from './sample';
import { source } from './source';

const ID = 'r-dal';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const sending = () => usePendingPhotos.getState().photos.map((p) => p.made);
const resize = jest.fn();

beforeEach(() => {
  SAMPLE_COOKS[ID] = [];
  useMe.setState({ signedIn: true });
  // A phone's own photo: 4032 by 3024.
  const picture = (width: number, height: number): object => ({
    ...{ width, height },
    renderAsync: async () => picture(width, height),
    saveAsync: async () => ({ uri: `file:///small-${width}.jpg` }),
    resize: resize.mockImplementation((to: { width: number }) => picture(to.width, 1200)),
  });
  jest
    .mocked(ImageManipulator.manipulate)
    .mockImplementation(((of: unknown) =>
      typeof of === 'string' ? picture(4032, 3024) : of) as never);
});
afterEach(() => {
  jest.restoreAllMocks();
  queryClient.clear();
});

it('shows your photo at once, then keeps a smaller one; every cook counts, each person once', async () => {
  const failed = jest.fn();
  postPhoto(ID, 'file:///mine.heic', failed);
  expect(sending()).toMatchObject([{ uri: 'file:///mine.heic', mine: true, sending: true }]);
  await wait(1200);
  expect(sending()).toEqual([]);
  expect(resize).toHaveBeenCalledWith({ width: 1600 });
  postPhoto(ID, undefined, failed);
  await wait(500);
  expect(failed).not.toHaveBeenCalled();
  const { made } = await source.getMade(ID);
  expect(made).toMatchObject([{ mine: true, uri: 'file:///small-1600.jpg' }]);
  expect(SAMPLE_COOKS[ID]).toHaveLength(2);
  expect(SAMPLE_RECIPES.find((r) => r.id === ID)!.cookCount).toBe(1);
  expect(await source.getCooks(ID)).toMatchObject([{ photo: true }]);
  await source.removePhoto(made[0].id);
  expect((await source.getMade(ID)).made).toEqual([]);
});

it('tries again where it stopped: it isn’t cooked twice', async () => {
  jest.spyOn(source, 'sendPhoto').mockRejectedValueOnce(new Error('offline'));
  let again: () => void = () => {};
  postPhoto(ID, 'file:///mine.heic', (retry) => (again = retry));
  await wait(500);
  expect(sending()).toEqual([]);
  again();
  expect(sending()).toHaveLength(1);
  await wait(1200);
  expect(sending()).toEqual([]);
  expect(SAMPLE_COOKS[ID]).toHaveLength(1);
});
