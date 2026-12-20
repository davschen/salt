import { renderHook } from '@testing-library/react-native';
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
