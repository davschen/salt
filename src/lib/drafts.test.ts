/// <reference types="jest" />
import * as FileSystem from 'expo-file-system/legacy';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { deleteDraft, draftVideo, publishDraft, saveDraft, useDrafts } from './drafts';
import { newStep } from './steps';

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///documents/',
  makeDirectoryAsync: jest.fn(async () => undefined),
  moveAsync: jest.fn(async () => undefined),
  deleteAsync: jest.fn(async () => undefined),
  readDirectoryAsync: jest.fn(async () => []),
}));

const work = {
  ...{ owner: 'me', duration: 10, hue: 0, intro: true, steps: [newStep(0)] },
  ...{ title: 'Soup', description: '', serves: 2, access: 'free' as const },
};
const drafts = () => useDrafts.getState().drafts;
beforeEach(() => {
  jest.clearAllMocks();
  useDrafts.setState({ drafts: [] });
});

it('moves the video out of the cache once, and leaves it there when saved again', async () => {
  await saveDraft({ ...work, uri: 'file:///cache/upload-1.MOV' });
  const [draft] = drafts();
  expect(draftVideo(draft)).toBe(`file:///documents/drafts/${draft.id}.mov`);
  await saveDraft({ ...work, id: draft.id, title: 'Stew', uri: draftVideo(draft) });
  expect(FileSystem.moveAsync).toHaveBeenCalledTimes(1);
  expect(drafts()).toMatchObject([{ title: 'Stew', file: draft.file }]);
});

it("doesn't list a draft whose video couldn't be kept", async () => {
  jest.mocked(FileSystem.moveAsync).mockRejectedValueOnce(new Error('full'));
  await expect(saveDraft({ ...work, uri: 'file:///cache/a.mp4' })).rejects.toThrow('full');
  expect(drafts()).toEqual([]);
});

it('keeps the video while a published draft uploads, and deletes it with a deleted one', async () => {
  await saveDraft({ ...work, id: 'a', uri: 'file:///cache/a.mp4' });
  const { done } = publishDraft('a');
  expect(drafts()).toEqual([]);
  expect(FileSystem.deleteAsync).not.toHaveBeenCalled();
  done();
  expect(FileSystem.deleteAsync).toHaveBeenCalledTimes(1);

  await saveDraft({ ...work, id: 'b', uri: 'file:///cache/b.mp4' });
  deleteDraft('b');
  expect(FileSystem.deleteAsync).toHaveBeenLastCalledWith(
    'file:///documents/drafts/b.mp4',
    expect.anything(),
  );
});

it('converts drafts saved before steps had ids', async () => {
  const eggs = [{ qty: 2, unit: '', name: 'eggs' }];
  const old = {
    ...{ id: 'd', owner: 'me', savedAt: 1, duration: 60, hue: 0, title: 'Old', description: '' },
    ...{ serves: 4, access: 'free', intro: true, marks: [0, 20.5] },
    text: { '0.00': 'Biscuits', '20.50': 'Rest 30 minutes' },
    ingredients: { '20.50': eggs },
    timing: { '20.50': { timing: null, mine: true } },
  };
  await AsyncStorage.setItem(
    'salt.drafts',
    JSON.stringify({ state: { drafts: [old] }, version: 0 }),
  );
  await useDrafts.persist.rehydrate();
  const [draft] = drafts();
  expect(draft).toMatchObject({ id: 'd', title: 'Old' });
  expect(draft).not.toHaveProperty('marks');
  expect(draft.steps).toMatchObject([
    { start: 0, text: 'Biscuits', ingredients: [], timing: null, touched: true },
    { start: 20.5, text: 'Rest 30 minutes', ingredients: eggs, timing: { mine: true } },
  ]);
  expect(draft.steps[0].id).not.toBe(draft.steps[1].id);
});
