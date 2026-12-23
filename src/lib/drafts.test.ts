/// <reference types="jest" />
import * as FileSystem from 'expo-file-system/legacy';

import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  deleteDraft,
  draftVideo,
  dropVideo,
  keepVideo,
  publishDraft,
  saveDraft,
  useDrafts,
  withVideo,
} from './drafts';
import { newStep } from './steps';

jest.mock('expo-file-system/legacy', () => {
  const files = new Set<string>();
  const add = async ({ to }: { to: string }) => void files.add(to);
  return {
    ...{ files, documentDirectory: 'file:///documents/' },
    makeDirectoryAsync: jest.fn(async () => undefined),
    moveAsync: jest.fn(add),
    copyAsync: jest.fn(add),
    deleteAsync: jest.fn(async (uri: string) => void files.delete(uri)),
    getInfoAsync: jest.fn(async (uri: string) => ({ exists: files.has(uri) })),
    readDirectoryAsync: jest.fn(async () => [...files].map((f) => f.split('/').pop())),
  };
});
const { files } = FileSystem as unknown as { files: Set<string> };

const work = {
  ...{ owner: 'me', duration: 10, hue: 0, intro: true, steps: [newStep(0)] },
  ...{ title: 'Soup', description: '', serves: 2, access: 'free' as const },
};
const drafts = () => useDrafts.getState().drafts;
beforeEach(() => {
  jest.clearAllMocks();
  files.clear();
  useDrafts.setState({ drafts: [] });
});

it('keeps a picked video from the start, and doesn’t move it again', async () => {
  const uri = await keepVideo('file:///photos/IMG_1.MOV', true);
  expect(uri).toMatch(/^file:\/\/\/documents\/drafts\/video-\d+\.mov$/);
  await saveDraft({ ...work, uri });
  const [draft] = drafts();
  expect(draftVideo(draft)).toBe(uri);
  await saveDraft({ ...work, id: draft.id, title: 'Stew', uri: draftVideo(draft) });
  expect(FileSystem.copyAsync).toHaveBeenCalledTimes(1);
  expect(FileSystem.moveAsync).not.toHaveBeenCalled();
  expect(drafts()).toMatchObject([{ title: 'Stew', file: draft.file }]);
  // A draft holds it.
  dropVideo(uri);
  expect(files.has(uri)).toBe(true);
  deleteDraft(draft.id);
  await Promise.resolve();
  expect(files.has(uri)).toBe(false);
});

it('copies a missing video from the library again, or says it can’t', async () => {
  await saveDraft({ ...work, library: 'ph://1', uri: await keepVideo('file:///cache/a.mp4') });
  files.clear();
  const again = jest.fn(() => keepVideo('file:///photos/a.mov', true));
  const found = await withVideo(drafts()[0], again);
  expect(again).toHaveBeenCalledWith('ph://1');
  expect(drafts()[0].file).toBe(found!.file);
  expect(files.has(draftVideo(found!)!)).toBe(true);
  // There: nothing to do.
  expect(await withVideo(drafts()[0], again)).toBe(drafts()[0]);
  expect(again).toHaveBeenCalledTimes(1);
  files.clear();
  expect(await withVideo({ ...drafts()[0], library: undefined }, again)).toBeNull();
});

it('clears old videos no draft holds at launch, never a new one or a draft’s', async () => {
  const old = 'file:///documents/drafts/video-1700000000000.mp4';
  files.add(old);
  const uri = await keepVideo('file:///cache/a.mp4');
  const held = 'file:///documents/drafts/draft-1700000000001.mp4';
  files.add(held);
  await saveDraft({ ...work, uri: held });
  await useDrafts.persist.rehydrate();
  await new Promise((r) => setTimeout(r));
  expect([...files].sort()).toEqual([held, uri].sort());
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
    expect.stringMatching(/^file:\/\/\/documents\/drafts\/video-\d+\.mp4$/),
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
