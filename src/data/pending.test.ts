/// <reference types="jest" />
import { publishPost, usePendingUploads } from './pending';
import { ME } from './sample';
import { source } from './source';

const input = {
  title: 'Lemon soup',
  description: '',
  access: 'free' as const,
  serves: 2,
  intro: false,
  chapters: [],
  media: { duration: 10, hue: 0, uri: 'file:///clip.mp4' },
};
const posts = () => Object.values(usePendingUploads.getState().byRecipe);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const upload = (done: Promise<string>, listen: (fn: (f: number) => void) => void = () => {}) => ({
  uri: 'file:///clip.mp4',
  progress: 0.1,
  done,
  listen,
});

beforeEach(() => usePendingUploads.setState({ byRecipe: {}, jumpTo: null }));
afterEach(() => jest.restoreAllMocks());

describe('publishing in the background', () => {
  it('shows the post at once, follows the upload, then lets go when the video is linked', async () => {
    let progress: (f: number) => void = () => {};
    let land: (id: string) => void = () => {};
    const done = new Promise<string>((resolve) => (land = resolve));
    const onLive = jest.fn();
    publishPost({ input, creator: ME, upload: upload(done, (fn) => (progress = fn)), onLive });

    expect(posts()).toMatchObject([{ progress: 0.1, recipe: { title: 'Lemon soup' } }]);
    const temporary = usePendingUploads.getState().jumpTo;
    progress(0.4);
    expect(posts()[0].progress).toBe(0.4);

    // Saved: the same post goes on under the real id, and Home's target follows.
    await wait(700);
    expect(Object.keys(usePendingUploads.getState().byRecipe)[0]).toMatch(/^r-/);
    expect(usePendingUploads.getState().jumpTo).not.toBe(temporary);
    progress(0.8);
    expect(posts()).toHaveLength(1);
    expect(posts()[0].progress).toBe(0.8);
    expect(onLive).not.toHaveBeenCalled();

    land('upload-1');
    await wait(1200);
    expect(onLive).toHaveBeenCalledWith(expect.stringMatching(/^r-/));
    expect(posts()).toHaveLength(0);
  });

  it('sends a broken upload again, then on Try again, without publishing twice', async () => {
    const save = jest.spyOn(source, 'publishRecipe');
    const send = jest
      .spyOn(source, 'uploadVideo')
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValue('upload-2');
    publishPost({ input, creator: ME, upload: upload(Promise.reject(new Error('network'))) });
    await wait(700);
    expect(posts()[0].failed).toBe(true);
    posts()[0].retry();
    await wait(1200);
    expect(posts()).toHaveLength(0);
    expect(send).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('keeps the post when saving fails, and Try again saves it', async () => {
    const save = jest.spyOn(source, 'publishRecipe').mockRejectedValueOnce(new Error('offline'));
    publishPost({ input, creator: ME });
    await wait(50);
    expect(posts()[0].failed).toBe(true);
    posts()[0].retry();
    await wait(1200);
    expect(save).toHaveBeenCalledTimes(2);
    expect(posts()).toHaveLength(0);
  });
});
