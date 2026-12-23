import { ImageManipulator } from 'expo-image-manipulator';
import { createVideoPlayer } from 'expo-video';

import { readFrames } from './read-frames';

jest.mock('expo-video', () => ({ createVideoPlayer: jest.fn() }));

/** A phone whose videos store a whole picture every `every` seconds. */
const phone = (every: number, length: number) => {
  const asked: number[][] = [];
  const player = {
    status: 'readyToPlay',
    release: jest.fn(),
    generateThumbnailsAsync: async (times: number[]) => {
      asked.push(times);
      const exact = times.every((t) => t < length);
      return times.map((t) => ({
        actualTime: exact ? t : Math.floor(Math.min(t, length - 0.1) / every) * every,
      }));
    },
  };
  jest.mocked(createVideoPlayer).mockReturnValue(player as never);
  jest.mocked(ImageManipulator.manipulate).mockImplementation(() => {
    const picture = {
      renderAsync: async () => ({ saveAsync: async () => ({ base64: 'x' }) }),
      resize: () => picture,
    };
    return picture as never;
  });
  return asked;
};
const gaps = (times: number[]) => times.slice(1).map((t, i) => t - times[i]);

it('takes the pictures stored whole, which are quick, when there are enough', async () => {
  const asked = phone(1, 30);
  const frames = await readFrames('a.mp4', 30, () => {});
  expect(frames).toHaveLength(30);
  expect(asked.every((times) => times.some((t) => t > 30))).toBe(true);
});

it('fills the gaps with exact ones when they are far apart, in order and once each', async () => {
  phone(5, 30);
  const seen: number[] = [];
  const frames = await readFrames('b.mp4', 30, (f) => seen.push(f.length));
  const times = frames.map((f) => f.time);
  expect(times).toEqual([...new Set(times)].sort((a, b) => a - b));
  expect(Math.max(...gaps(times))).toBeLessThanOrEqual(1.6);
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
});

it('hands over each part once it’s read: every picture once, in order', async () => {
  phone(5, 40);
  const parts: number[][] = [];
  const frames = await readFrames(...(['c.mp4', 40, () => {}] as const), (big) =>
    parts.push(big.map((f) => f.time)),
  );
  expect(parts).toHaveLength(3);
  expect(parts.flat()).toEqual(frames.map((f) => f.time));
  expect(Math.max(...parts.map((p) => p.length))).toBeLessThanOrEqual(20);
});
