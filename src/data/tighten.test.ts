import { tighten } from '../../supabase/functions/_shared/tighten';

/** A picture here is the name of a shot; each shot has a colour of its own. */
jest.mock('../../supabase/functions/_shared/jpeg', () => ({
  tinyJpeg: (data: Uint8Array) => ({
    ...{ width: 8, height: 8 },
    rgb: new Uint8ClampedArray(192).fill(String.fromCharCode(...data) === 'a' ? 10 : 240),
  }),
}));

/** Shot "a", then "b" from 12.4 seconds. */
const at = (time: number) => ({ time, jpeg: btoa(time < 12.4 ? 'a' : 'b') });
const frames = Array.from({ length: 40 }, (_, i) => at(i));
const read = async (times: number[]) => times.map(at);

it('finds the exact moment the shot changes, in four rounds', async () => {
  const rounds = jest.fn(read);
  const [first, second] = await tighten([0, 13], frames, [], [12.5], rounds);
  expect(first).toBe(0);
  expect(second).toBeGreaterThanOrEqual(12.4);
  expect(second).toBeLessThan(12.47);
  expect(rounds).toHaveBeenCalledTimes(4);
});

it('goes to the pause before the sentence in one long take, and leaves the rest', async () => {
  const cues = [
    { start: 5, end: 19, text: 'Mix it.' },
    { start: 20.6, end: 24, text: 'Now fry it.' },
    { start: 30.1, end: 32, text: 'Serve.' },
  ];
  expect(await tighten([0, 20, 26, 30], frames, cues, [], read)).toEqual([0, 20.3, 26, 29.8]);
});

it('never puts steps on top of each other, or trips over a picture it can’t get', async () => {
  const cues = [{ start: 20.9, end: 24, text: 'Now fry it.' }];
  expect(await tighten([0, 20, 21], frames, cues, [], read)).toEqual([0, 20, 21]);
  const none = async (times: number[]) => times.map(() => null);
  expect(await tighten([0, 13], frames, [], [12.5], none)).toEqual([0, 13]);
});

it('never moves a start that’s at a sentence into it, for a shot change nearby', async () => {
  const at = (time: number) => ({ time, jpeg: '' });
  const read = jest.fn(async () => []);
  const cues = [{ start: 10, end: 14, text: 'Now the sauce.' }];
  expect(await tighten([0, 9.7], [at(9), at(10), at(11)], cues, [10.5], read)).toEqual([0, 9.7]);
  expect(read).not.toHaveBeenCalled();
});
