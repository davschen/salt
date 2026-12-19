/// <reference types="jest" />
import { finishUpload, usePendingUploads } from './pending';

describe('uploads finishing after publish', () => {
  it('tracks progress, links the video when it lands, then forgets it', async () => {
    let progress: (f: number) => void = () => {};
    let land: (id: string) => void = () => {};
    const done = new Promise<string>((resolve) => (land = resolve));
    finishUpload('r-new', 'file:///clip.mp4', done, (fn) => (progress = fn));
    expect(usePendingUploads.getState().byRecipe['r-new']).toMatchObject({ progress: 0 });
    progress(0.4);
    expect(usePendingUploads.getState().byRecipe['r-new']?.progress).toBe(0.4);
    land('upload-1');
    await new Promise((r) => setTimeout(r, 1500));
    expect(usePendingUploads.getState().byRecipe['r-new']).toBeUndefined();
  });

  it('marks the upload failed when it breaks', async () => {
    const done = Promise.reject(new Error('network'));
    finishUpload('r-broken', 'file:///clip.mp4', done, () => {});
    await new Promise((r) => setTimeout(r, 50));
    expect(usePendingUploads.getState().byRecipe['r-broken']?.failed).toBe(true);
  });
});
