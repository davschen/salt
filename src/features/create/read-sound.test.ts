import fs from 'fs';

import { soundIn, type Read } from './read-sound';

/** Reads as the phone does: a piece at a time, less at the end of the file. */
function open(path: string, part = 1): [Read, number, () => number] {
  const whole = new Uint8Array(fs.readFileSync(path));
  const file = whole.slice(0, whole.length * part);
  let read = 0;
  const piece: Read = async (at, length) => {
    const bytes = file.slice(at, at + length);
    read += bytes.length;
    return bytes;
  };
  return [piece, file.length, () => read];
}

it('copies the sound out exactly, reading only what it needs', async () => {
  const [read, size, total] = open('test/fixtures/sound.mov');
  const sound = await soundIn(read, size);
  // What ffmpeg copies out of the same file.
  const right = new Uint8Array(fs.readFileSync('test/fixtures/sound.aac'));
  expect(sound?.bytes).toEqual(right);
  expect(sound?.seconds).toBeCloseTo(1, 0);
  expect(Math.abs(sound!.shift)).toBeLessThan(0.1);
  expect(total()).toBeLessThan(size);
});

it('finds none in a silent video', async () => {
  const [read, size] = open('assets/sample/clip.mp4');
  expect(await soundIn(read, size)).toBeNull();
});

it('refuses what isn’t a video, or is cut short', async () => {
  const [text, length] = open('package.json');
  await expect(soundIn(text, length)).rejects.toThrow();
  const [read, size] = open('test/fixtures/sound.mov', 0.5);
  await expect(soundIn(read, size)).rejects.toThrow();
});
