/// <reference types="jest" />
import { queryClient } from './cache';
import { publishPost, usePendingUploads } from './pending';
import { ME } from './sample';
import { source } from './source';
import type { Line } from './trip';

const input = {
  title: 'Lemon soup',
  description: '',
  access: 'free' as const,
  serves: 2,
  intro: false,
  chapters: [],
  media: { duration: 10, uri: 'file:///clip.mp4' },
};
const posts = () => Object.values(usePendingUploads.getState().byRecipe);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const upload = (done: Promise<string>, listen: (fn: (line: Line) => void) => void = () => {}) => ({
  uri: 'file:///clip.mp4',
  progress: 0.1,
  done,
  listen,
});

beforeEach(() => usePendingUploads.setState({ byRecipe: {}, jumpTo: null }));
afterEach(() => {
  jest.restoreAllMocks();
  // What it keeps for a day would hold Jest open.
  queryClient.clear();
});

describe('publishing in the background', () => {
  it('shows the post at once, follows the upload, then lets go when the video is linked', async () => {
    let progress: (f: number) => void = () => {};
    let land: (id: string) => void = () => {};
    const done = new Promise<string>((resolve) => (land = resolve));
    const onLive = jest.fn();
    publishPost({
      input,
      creator: ME,
      upload: upload(
        done,
        (fn) => (progress = (f) => fn({ is: 'fine', sent: f * 100, total: 100 })),
      ),
      onLive,
    });

    expect(posts()).toMatchObject([{ recipe: { title: 'Lemon soup' } }]);
    expect(posts()[0].progress).toBeCloseTo(0.09);
    const temporary = usePendingUploads.getState().jumpTo;
    progress(0.4);
    expect(posts()[0].progress).toBeCloseTo(0.36);

    // Saved: the same post goes on under the real id, and Home's target follows.
    await wait(700);
    expect(Object.keys(usePendingUploads.getState().byRecipe)[0]).toMatch(/^r-/);
    expect(usePendingUploads.getState().jumpTo).not.toBe(temporary);
    progress(0.8);
    expect(posts()).toHaveLength(1);
    expect(posts()[0].progress).toBeCloseTo(0.72);
    // Sent again from the start: it never goes back.
    progress(0.1);
    expect(posts()[0].progress).toBeCloseTo(0.72);
    expect(onLive).not.toHaveBeenCalled();

    land('upload-1');
    await wait(1200);
    expect(onLive).toHaveBeenCalledWith(expect.stringMatching(/^r-/));
    expect(posts()).toHaveLength(0);
  });

  it('counts linking the video too, and the post is there at the end, before the lists are fetched', async () => {
    let link: () => void = () => {};
    jest.spyOn(source, 'attachVideo').mockReturnValue(new Promise((resolve) => (link = resolve)));
    const fetched = jest
      .spyOn(queryClient, 'invalidateQueries')
      .mockReturnValue(new Promise(() => {}));
    const page = { picks: [], latest: [], recipes: [], next: null };
    queryClient.setQueryData(['home'], { pages: [page], pageParams: [null] });
    // It had finished before the tap on Publish.
    const done = { ...upload(Promise.resolve('upload-1')), progress: 1 };
    publishPost({ input, creator: ME, upload: done, preview: { uri: 'data:cover' } });
    expect(posts()[0].progress).toBeCloseTo(0.9);
    await wait(1500);
    expect(posts()[0].progress).toBeGreaterThan(0.91);
    expect(posts()[0].progress).toBeLessThan(0.99);
    link();
    await wait(50);
    expect(posts()).toHaveLength(0);
    const { pages } = queryClient.getQueryData<{ pages: (typeof page)[] }>(['home'])!;
    expect(pages[0].recipes).toMatchObject([
      { title: 'Lemon soup', media: { uri: 'file:///clip.mp4', poster: 'data:cover' } },
    ]);
    expect(pages[0].latest).toHaveLength(1);
    expect(fetched).toHaveBeenCalledTimes(1);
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
