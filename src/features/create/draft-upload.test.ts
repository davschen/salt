/// <reference types="jest" />

import { act } from '@testing-library/react-native';

import { uploaded, useDraft } from './draft-store';

describe('draft upload', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    useDraft.getState().reset();
  });

  afterEach(() => {
    useDraft.getState().reset();
    jest.useRealTimers();
  });

  it('tracks upload progress and stores the upload id', async () => {
    useDraft.getState().start({ uri: 'file:///a.mp4', duration: 60, hue: 0 });
    useDraft.getState().startUpload();

    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(useDraft.getState().upload?.progress).toBeGreaterThan(0);

    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(useDraft.getState().upload?.id).toMatch(/^sample-upload-/);
  });

  it('uploaded resolves to the upload id', async () => {
    useDraft.getState().start({ uri: 'file:///a.mp4', duration: 60, hue: 0 });
    useDraft.getState().startUpload();

    await act(async () => {
      jest.advanceTimersByTime(6000);
    });
    const id = useDraft.getState().upload?.id;
    expect(id).toMatch(/^sample-upload-/);
    await expect(uploaded()).resolves.toBe(id);
  });

  it('uploaded resolves to null when the clip has no uri', async () => {
    useDraft.getState().start({ duration: 60, hue: 0 });
    await expect(uploaded()).resolves.toBeNull();
  });

  it('prepare clears the clip and sets preparing, start sets preparing false', async () => {
    useDraft.getState().start({ uri: 'file:///a.mp4', duration: 60, hue: 0 });
    expect(useDraft.getState().clip?.uri).toBe('file:///a.mp4');
    expect(useDraft.getState().preparing).toBe(false);

    useDraft.getState().prepare();
    expect(useDraft.getState().clip).toBeNull();
    expect(useDraft.getState().preparing).toBe(true);

    useDraft.getState().start({ duration: 30, hue: 1 });
    expect(useDraft.getState().preparing).toBe(false);
    expect(useDraft.getState().clip).toEqual({ duration: 30, hue: 1 });
  });
});
