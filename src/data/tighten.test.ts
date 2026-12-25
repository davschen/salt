import { exactly, tighten } from '../../supabase/functions/_shared/tighten';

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
const starts = (...said: Parameters<typeof tighten>) => tighten(...said).map((s) => s.at);

it('finds the exact moment the shot changes, in four rounds', async () => {
  const rounds = jest.fn(async (times: number[]) => times.map(at));
  const cuts = await exactly(frames, rounds);
  expect(cuts).toHaveLength(1);
  expect(cuts[0]).toBeGreaterThanOrEqual(12.4);
  expect(cuts[0]).toBeLessThan(12.47);
  expect(rounds).toHaveBeenCalledTimes(4);
  // A picture it can't get: the one after the change, at most a second late.
  expect(await exactly(frames, async (times) => times.map(() => null))).toEqual([13]);
});

it('goes to a cut nearby when nobody talks, and leaves the rest', () => {
  expect(tighten([0, 13, 20], [], [12.42])).toEqual([
    { at: 0, by: null },
    { at: 12.42, by: 'cut' },
    { at: 20, by: null },
  ]);
});

it('goes to the pause before the sentence in one long take', () => {
  const cues = [
    { start: 5, end: 19, text: 'Mix it.' },
    { start: 20.6, end: 24, text: 'Now fry it.' },
    { start: 30.1, end: 32, text: 'Serve.' },
  ];
  expect(starts([0, 20, 26, 30], cues, [])).toEqual([0, 20.3, 26, 29.8]);
});

it('lets the voice pick the moment and the cut the frame', () => {
  const cues = [
    { start: 5, end: 8, text: 'Mix it.' },
    { start: 10, end: 14, text: 'Now the sauce.' },
  ];
  const start = (...cuts: number[]) => tighten([0, 9.7], cues, cuts)[1];
  // Up to a second before the sentence, or 0.3 after it.
  expect(start(9.05)).toEqual({ at: 9.05, by: 'cut' });
  expect(start(9.5)).toEqual({ at: 9.5, by: 'cut' });
  expect(start(10.25)).toEqual({ at: 10.25, by: 'cut' });
  // Further off, the voice.
  expect(start(8.9)).toEqual({ at: 9.7, by: 'voice' });
  expect(start(10.4)).toEqual({ at: 9.7, by: 'voice' });
  // Of two, the one nearest the sentence.
  expect(start(9.1, 9.9)).toEqual({ at: 9.9, by: 'cut' });
});

it('never puts steps on top of each other', () => {
  const cues = [{ start: 20.9, end: 24, text: 'Now fry it.' }];
  expect(starts([0, 20, 21], cues, [])).toEqual([0, 20, 21]);
  expect(starts([0, 20, 21], [], [20.6])).toEqual([0, 20, 21]);
});
