/// <reference types="jest" />

import { act } from '@testing-library/react-native';

import { source } from '@/data/source';

import { handOffUpload, useDraft } from './draft-store';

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

  it('deletes a finished upload that is closed, not one handed off to publishing', async () => {
    const discard = jest.spyOn(source, 'discardUpload');
    const upload = async () => {
      useDraft.getState().start({ uri: 'file:///a.mp4', duration: 60, hue: 0 });
      useDraft.getState().startUpload();
      await act(async () => jest.advanceTimersByTime(6000));
    };
    await upload();
    handOffUpload();
    await act(async () => useDraft.getState().reset());
    expect(discard).not.toHaveBeenCalled();

    await upload();
    await act(async () => useDraft.getState().reset());
    expect(discard).toHaveBeenCalledWith(expect.stringMatching(/^sample-upload-/));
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
