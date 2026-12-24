import { useFrameCallback } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const post = (line: string) => void fetch('http://127.0.0.1:9099/', { method: 'POST', body: line }).catch(() => {});
export const note = (what: string, at: number) => post(`${at} ${what}`);
const stall = (at: number, ms: number) => post(`${at} stall ${ms}`);

/** Every time the phone's main thread misses frames, wherever that is. */
export function Ticks() {
  useFrameCallback(({ timeSincePreviousFrame: ms }) => {
    if (ms && ms > 25) scheduleOnRN(stall, Date.now(), Math.round(ms));
  });
  return null;
}
