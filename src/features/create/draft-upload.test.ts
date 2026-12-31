/// <reference types="jest" />

import { act } from '@testing-library/react-native';

import { FINE } from '@/data';
import { source } from '@/data/source';

import { handOffUpload, letVideoGo, useDraft } from './draft-store';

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
    useDraft.getState().start({ uri: 'file:///a.mp4', duration: 60 });
    useDraft.getState().startUpload();
    // It waits for what the steps are made of.
    await act(async () => jest.advanceTimersByTime(1000));
    expect(useDraft.getState().upload?.progress).toBe(0);
    letVideoGo();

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
      useDraft.getState().start({ uri: 'file:///a.mp4', duration: 60 });
      useDraft.getState().startUpload();
      letVideoGo();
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

  it('publishing starts it at once, and goes on from an address it had', async () => {
    const send = jest.spyOn(source, 'uploadVideo').mockReturnValue(new Promise(() => {}));
    const address = { id: 'u-1', url: 'https://mux.test/1', size: 9 };
    useDraft.getState().start({ uri: 'file:///a.mp4', duration: 60 });
    useDraft.setState({ upload: { progress: 0, id: null, failed: false, line: FINE, address } });
    useDraft.getState().startUpload();
    expect(send).not.toHaveBeenCalled();
    expect(handOffUpload()?.uri).toBe('file:///a.mp4');
    expect(send).toHaveBeenCalledWith('file:///a.mp4', expect.objectContaining({ address }));
    send.mockRestore();
  });

  it('prepare clears the clip and sets preparing, start sets preparing false', async () => {
    useDraft.getState().start({ uri: 'file:///a.mp4', duration: 60 });
    expect(useDraft.getState().clip?.uri).toBe('file:///a.mp4');
    expect(useDraft.getState().preparing).toBe(false);

    useDraft.getState().prepare();
    expect(useDraft.getState().clip).toBeNull();
    expect(useDraft.getState().preparing).toBe(true);

    useDraft.getState().start({ duration: 30 });
    expect(useDraft.getState().preparing).toBe(false);
    expect(useDraft.getState().clip).toEqual({ duration: 30 });
  });
});
