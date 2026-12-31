/// <reference types="jest" />

import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { FINE, type Line } from '@/data';

import { FULL, STOPPED, useWeak } from './weak-line';

const at = (is: Line['is'], sent = 404, total = 1000): Line => ({ is, sent, total });
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('says it in the owner’s words, each for two seconds at least, and once to a screen reader', async () => {
  const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockReturnValue();
  const { result, rerender } = await renderHook(({ s }: { s: Line }) => useWeak(s), {
    initialProps: { s: FINE },
  });
  const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));
  expect(result.current).toBeNull();
  await rerender({ s: at('slow') });
  expect(result.current?.line).toBe('Slow connection. 40% sent');
  await rerender({ s: at('slow', 550) });
  expect(result.current?.line).toBe('Slow connection. 55% sent');
  // More to send was found: the number doesn't go back.
  await rerender({ s: at('slow', 560, 2000) });
  expect(result.current?.line).toBe('Slow connection. 55% sent');
  expect(say).toHaveBeenCalledTimes(1);
  // Comes and goes: it stays, then says what's true.
  await wait(500);
  await rerender({ s: at('stalled') });
  expect(result.current?.is).toBe('slow');
  await wait(1500);
  expect(result.current?.line).toBe('Weak connection. Trying again');
  await wait(2000);
  await rerender({ s: at('stopped') });
  expect(result.current?.line).toBe(STOPPED);
  await rerender({ s: FINE });
  expect(result.current?.line).toBe(STOPPED);
  await wait(2000);
  expect(result.current).toBeNull();
  await rerender({ s: at('full') });
  expect(result.current?.line).toBe(FULL);
  await wait(2000);
  // No connection at all has its own words.
  await rerender({ s: at('offline') });
  expect(result.current).toBeNull();
  expect(say.mock.calls.map(([line]) => line)).toEqual([
    ...['Slow connection. 40% sent', 'Weak connection. Trying again', STOPPED, FULL],
  ]);
});
