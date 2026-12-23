/// <reference types="jest" />
import { queryClient } from './cache';
import { heldMedia, holdMedia, whenReady } from './ready';

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it('plays the phone’s copy until the links come, looking once however often it’s asked', async () => {
  const refresh = jest.spyOn(queryClient, 'invalidateQueries').mockResolvedValue();
  const links = jest
    .fn()
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({ poster: undefined });
  holdMedia('r1', { uri: 'file:///a.mp4', duration: 9, hue: 0 });
  const done = whenReady('r1', links);
  expect(whenReady('r1', links)).toBe(done);
  await jest.advanceTimersByTimeAsync(3000);
  expect(heldMedia('r1')?.uri).toBe('file:///a.mp4');
  expect(refresh).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(3000);
  expect(await done).toBe(true);
  expect(heldMedia('r1')).toBeUndefined();
  expect(links).toHaveBeenCalledTimes(3);
  expect(refresh).toHaveBeenCalledTimes(1);
});
