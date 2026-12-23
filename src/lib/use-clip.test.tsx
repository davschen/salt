import { act, renderHook } from '@testing-library/react-native';
import type { VideoPlayer } from 'expo-video';

import { useClip } from './use-clip';

jest.mock('expo', () => ({ useEventListener: jest.fn() }));

const cardPlayer = () =>
  ({
    play: jest.fn(),
    pause: jest.fn(),
    seekBy: jest.fn(),
    currentTime: 7,
    playing: true,
    muted: true,
    loop: true,
    timeUpdateEventInterval: 0,
  }) as unknown as VideoPlayer;

describe('useClip borrowing a feed card player', () => {
  it('plays through the card player, already at its time, then gives it back as it was', async () => {
    const card = cardPlayer();
    const { result, unmount } = await renderHook(() =>
      useClip({ uri: 'https://v/x.m3u8', duration: 30, hue: 0 }, { autoplay: true, borrow: card }),
    );
    expect(result.current.player).toBe(card);
    expect(result.current.time).toBe(7);
    expect(result.current.playing).toBe(true);
    expect(card.muted).toBe(false);
    expect(card.loop).toBe(false);
    await unmount();
    expect(card.muted).toBe(true);
    expect(card.loop).toBe(true);
    expect(card.play).toHaveBeenCalled();
  });
});

describe('useClip counting plays of a range', () => {
  it('counts each time the range starts over', async () => {
    jest.useFakeTimers();
    const { result } = await renderHook(() =>
      useClip({ duration: 10, hue: 0 }, { autoplay: true, range: [0, 1] }),
    );
    expect(result.current.loops).toBe(0);
    // One tick at a time, as the app renders them.
    for (let i = 0; i < 23; i++) {
      await act(async () => {
        jest.advanceTimersByTime(100);
      });
    }
    expect(result.current.loops).toBe(2);
    jest.useRealTimers();
  });
});

describe('useClip at the end of a video', () => {
  it('says it ended when it plays to the end without looping, and not once it plays again', async () => {
    jest.useFakeTimers();
    const { result } = await renderHook(() =>
      useClip({ duration: 0.5, hue: 0 }, { autoplay: true }),
    );
    for (let i = 0; i < 7; i++) {
      await act(async () => {
        jest.advanceTimersByTime(100);
      });
    }
    expect(result.current.ended).toBe(true);
    expect(result.current.playing).toBe(false);
    await act(async () => result.current.toggle());
    expect(result.current.ended).toBe(false);
    jest.useRealTimers();
  });
});
