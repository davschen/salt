/// <reference types="jest" />
import { act, renderHook } from '@testing-library/react-native';
import type { VideoPlayer } from 'expo-video';

import { usePlayer } from './players';

type Fake = VideoPlayer & { status: string; say: (status: string) => void; uri: string | null };
const mockMade: Fake[] = [];
jest.mock('expo-video', () => ({
  createVideoPlayer: (uri: string | null) => {
    const heard = new Set<(e: { status: string }) => void>();
    const player = {
      ...{
        uri,
        status: uri ? 'loading' : 'idle',
        muted: false,
        pause: jest.fn(),
        release: jest.fn(),
      },
      addListener: (_: string, f: (e: { status: string }) => void) => {
        heard.add(f);
        return { remove: () => heard.delete(f) };
      },
      say: (status: string) => {
        player.status = status;
        heard.forEach((f) => f({ status }));
      },
      replaceAsync: jest.fn(async (to: string) => {
        player.uri = to;
        player.status = 'loading';
      }),
    };
    mockMade.push(player as never);
    return player;
  },
}));

const pass = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const open = () => renderHook(() => usePlayer('https://v/x.m3u8', () => {}));

beforeEach(() => {
  jest.useFakeTimers();
  mockMade.length = 0;
});
afterEach(async () => {
  // Whatever still starts is let go of after ten seconds.
  await pass(20_000);
  jest.useRealTimers();
});

it('lets go of a player that plays at once', async () => {
  const { unmount } = await open();
  mockMade[0].say('readyToPlay');
  await unmount();
  await pass(0);
  expect(mockMade[0].release).toHaveBeenCalledTimes(1);
});

it('waits for one that is still starting: silent, and gone a second after it has', async () => {
  const { unmount } = await open();
  await unmount();
  await pass(500);
  expect(mockMade[0].release).not.toHaveBeenCalled();
  expect(mockMade[0].pause).toHaveBeenCalled();
  expect(mockMade[0].muted).toBe(true);
  mockMade[0].say('readyToPlay');
  await pass(900);
  expect(mockMade[0].release).not.toHaveBeenCalled();
  await pass(200);
  expect(mockMade[0].release).toHaveBeenCalledTimes(1);
});

it('gives up on one that never starts after ten seconds', async () => {
  const { unmount } = await open();
  await unmount();
  await pass(9_900);
  expect(mockMade[0].release).not.toHaveBeenCalled();
  await pass(200);
  expect(mockMade[0].release).toHaveBeenCalledTimes(1);
});

it('starts no pile of them when it’s opened and closed fast', async () => {
  for (let i = 0; i < 6; i += 1) {
    const { unmount } = await open();
    await pass(300);
    await unmount();
    await pass(50);
  }
  expect(mockMade.filter((p) => p.uri)).toHaveLength(1);
  // The empty ones could go at once.
  expect(mockMade.slice(1).every((p) => jest.mocked(p.release).mock.calls.length === 1)).toBe(true);
  // Stay, and it gets its video.
  const { unmount } = await open();
  await pass(500);
  expect(mockMade.at(-1)!.uri).toBe('https://v/x.m3u8');
  await unmount();
});
