import { orAgain } from './steady';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const silent = () => new Promise<string>(() => {});

it('asks again beside a try that stays silent, and takes the first answer', async () => {
  const work = jest.fn().mockImplementationOnce(silent).mockResolvedValue('second');
  const answer = orAgain<string>(work, 6000);
  await jest.advanceTimersByTimeAsync(5999);
  expect(work).toHaveBeenCalledTimes(1);
  await jest.advanceTimersByTimeAsync(1);
  await expect(answer).resolves.toBe('second');
});

it('asks once when it’s answered, twice when it fails, and never more', async () => {
  const good = jest.fn().mockResolvedValue('first');
  await expect(orAgain(good, 6000)).resolves.toBe('first');
  await jest.advanceTimersByTimeAsync(10_000);
  expect(good).toHaveBeenCalledTimes(1);

  const bad = jest.fn().mockRejectedValue(new Error('offline'));
  await expect(orAgain(bad, 6000)).rejects.toThrow('offline');
  await jest.advanceTimersByTimeAsync(10_000);
  expect(bad).toHaveBeenCalledTimes(2);
});
